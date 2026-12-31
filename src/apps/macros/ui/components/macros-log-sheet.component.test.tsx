import { fireEvent, render, screen } from '@testing-library/react'
import { afterAll, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { toast } from '@/lib/ui/toast'
import { estimateMealAction } from '../../server/macros.actions'
import type { MealEstimate } from '../../server/macros.container'
import { useMacrosStore } from '../hooks/use-macros-store.hook'
import { MacrosLogSheet } from './macros-log-sheet.component'
import { MacrosStore } from './macros-store.component'

const photo = vi.hoisted(() => ({
  preview: null as string | null,
  photo: null as { mimeType: 'image/jpeg'; base64: string } | null,
  size: null as { width: number; height: number } | null,
  crop: null as { x: number; y: number; size: number } | null,
  cropSource: 'centre' as const,
  takenAt: null as Date | null,
  isReading: false,
  error: null as string | null,
  pick: vi.fn(),
  clear: vi.fn(),
  frameFood: vi.fn(),
  setCrop: vi.fn(),
  thumbnail: vi.fn((): { mimeType: 'image/jpeg'; base64: string } | null => null),
}))

vi.mock('../hooks/use-macros-photo.hook', () => ({ useMacrosPhoto: () => photo }))
vi.mock('../../server/macros.actions', () => ({ estimateMealAction: vi.fn() }))
vi.mock('@/lib/ui/toast', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }))

const ESTIMATE: MealEstimate = {
  isFood: true,
  name: 'Mee goreng',
  items: [{ name: 'Fried noodles', calories: 650 }],
  nutrition: { calories: 650, proteinG: 18, carbsG: 85, fatG: 26 },
  caloriesLow: 550,
  caloriesHigh: 780,
  confidence: 'low',
  checkTip: 'Was there an egg on top?',
  foodBox: null,
}

beforeAll(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 11, 12, 20))
})
afterAll(() => vi.useRealTimers())
beforeEach(() => {
  vi.clearAllMocks()
  Object.assign(photo, {
    preview: null,
    photo: null,
    size: null,
    crop: null,
    takenAt: null,
    isReading: false,
    error: null,
  })
  photo.thumbnail.mockReturnValue(null)
})

/** A photo picked and read: 4000 × 3000, starting as the middle square. */
const picked = () =>
  Object.assign(photo, {
    preview: 'blob:meal',
    photo: { mimeType: 'image/jpeg', base64: 'abc' },
    size: { width: 4000, height: 3000 },
    crop: { size: 3000, x: 500, y: 0 },
  })

/** Lists what was logged on a day, so a test can see where a save went. */
const DayList = ({ dateKey }: { dateKey: string }) => {
  const { data } = useMacrosStore()
  return (
    <ul aria-label="Logged">
      {data.entries
        .filter((entry) => entry.eatenOn === dateKey)
        .map((entry) => (
          <li key={entry.id}>
            {`${entry.name} · ${entry.nutrition.calories} · ${entry.estimateSource}`}
            {entry.photoPath && ' · with photo'}
            {entry.parts?.map((part) => ` · ${part.name}: ${part.kind}`)}
          </li>
        ))}
    </ul>
  )
}

const renderSheet = (dateKey = '2026-12-12', onOpenChange = vi.fn()) => {
  render(
    <MacrosStore start="empty">
      <MacrosLogSheet open onOpenChange={onOpenChange} dateKey={dateKey} />
      <DayList dateKey={dateKey} />
    </MacrosStore>,
  )
  return onOpenChange
}

it('needs words or a photo before asking the AI', async () => {
  renderSheet()
  expect(await screen.findByRole('button', { name: 'Count it with AI' })).toBeDisabled()
  fireEvent.change(screen.getByLabelText('What did you eat?'), { target: { value: 'mee goreng' } })
  expect(screen.getByRole('button', { name: 'Count it with AI' })).toBeEnabled()
})

it('sends the photo with the words, and shows a low-confidence estimate to check', async () => {
  picked()
  const foodBox = { x: 0.1, y: 0.1, width: 0.5, height: 0.5 }
  vi.mocked(estimateMealAction).mockResolvedValue({ ok: true, value: { ...ESTIMATE, foodBox } })
  renderSheet()
  expect(await screen.findByAltText('Thumbnail of the meal')).toHaveAttribute('src', 'blob:meal')
  fireEvent.click(screen.getByRole('button', { name: 'Count it with AI' }))
  expect(await screen.findByText(/Mee goreng · about 650 kcal/)).toBeInTheDocument()
  expect(estimateMealAction).toHaveBeenCalledWith({ text: '', photo: photo.photo })
  // The AI's food box frames the thumbnail, which shows again to check before saving.
  expect(photo.frameFood).toHaveBeenCalledWith(foodBox)
  expect(screen.getByRole('button', { name: 'Adjust thumbnail' })).toBeInTheDocument()
  expect(screen.getByText(/Likely 550 to 780\. Was there an egg on top\?/)).toBeInTheDocument()
})

it("shows each part's weight and calories when the AI gives several", async () => {
  vi.mocked(estimateMealAction).mockResolvedValue({
    ok: true,
    value: {
      ...ESTIMATE,
      items: [
        { name: 'Fried noodles', grams: 300, calories: 520 },
        { name: 'Fried egg', calories: 130 },
      ],
    },
  })
  renderSheet()
  fireEvent.change(await screen.findByLabelText('What did you eat?'), {
    target: { value: 'mee goreng with egg' },
  })
  fireEvent.click(screen.getByRole('button', { name: 'Count it with AI' }))
  const parts = await screen.findByRole('list', { name: 'What it was made of' })
  expect(parts).toHaveTextContent(/Fried noodles.*about 300 g.*520 kcal/)
  expect(parts).toHaveTextContent(/Fried egg.*130 kcal/)
})

it('saves what the meal was made of, with a kind the person corrected', async () => {
  vi.mocked(estimateMealAction).mockResolvedValue({
    ok: true,
    value: {
      ...ESTIMATE,
      items: [{ name: 'Kaya', grams: 20, calories: 60, kind: 'dairy', servedIn: 'plate' }],
    },
  })
  renderSheet()
  fireEvent.change(await screen.findByLabelText('What did you eat?'), {
    target: { value: 'kaya toast' },
  })
  fireEvent.click(screen.getByRole('button', { name: 'Count it with AI' }))
  fireEvent.click(await screen.findByRole('button', { name: /Kaya/ }))
  fireEvent.click(screen.getByRole('radio', { name: 'Sweets, pastries, sauces' }))
  fireEvent.click(screen.getByRole('button', { name: 'Save' }))
  expect(await screen.findByText(/Kaya: sweets/)).toBeInTheDocument()
})

it('waits for the photo to be read before counting', async () => {
  photo.preview = 'blob:meal'
  photo.isReading = true
  renderSheet()
  expect(await screen.findByRole('button', { name: 'Count it with AI' })).toBeDisabled()
})

it('says it is reading the photo, then removes a picked photo', async () => {
  photo.preview = 'blob:meal'
  photo.isReading = true
  const view = render(
    <MacrosStore start="empty">
      <MacrosLogSheet open onOpenChange={() => {}} dateKey="2026-12-12" />
    </MacrosStore>,
  )
  expect(await screen.findByText('Reading the photo…')).toBeInTheDocument()
  view.unmount()
  photo.isReading = false
  picked()
  renderSheet()
  fireEvent.click(await screen.findByRole('button', { name: 'Remove photo' }))
  expect(photo.clear).toHaveBeenCalled()
})

it('says when a photo could not be read', async () => {
  photo.error = 'Could not read that photo. Try another one.'
  renderSheet()
  expect(await screen.findByRole('alert')).toHaveTextContent('Could not read that photo')
})

it('says the AI failed when the call itself breaks', async () => {
  vi.mocked(estimateMealAction).mockRejectedValue(new Error('network'))
  renderSheet()
  fireEvent.change(await screen.findByLabelText('What did you eat?'), {
    target: { value: 'laksa' },
  })
  fireEvent.click(screen.getByRole('button', { name: 'Count it with AI' }))
  await vi.waitFor(() =>
    expect(toast.error).toHaveBeenCalledWith(
      'The AI could not count that. Try again, or enter it by hand.',
    ),
  )
})

it('logs an AI estimate on the day being viewed, then closes', async () => {
  vi.mocked(estimateMealAction).mockResolvedValue({ ok: true, value: ESTIMATE })
  const onOpenChange = renderSheet('2026-12-10')
  fireEvent.change(await screen.findByLabelText('What did you eat?'), {
    target: { value: 'mee goreng' },
  })
  fireEvent.click(screen.getByRole('button', { name: 'Count it with AI' }))
  fireEvent.click(await screen.findByRole('button', { name: 'Save' }))
  expect(await screen.findByText(/^Mee goreng · 650 · ai/)).toBeInTheDocument()
  expect(toast).toHaveBeenCalledWith('Logged Mee goreng')
  expect(onOpenChange).toHaveBeenCalledWith(false)
})

it('goes back from the form to the start', async () => {
  renderSheet()
  fireEvent.click(await screen.findByRole('button', { name: 'Enter by hand' }))
  expect(screen.getByLabelText('Food')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Back' }))
  expect(screen.getByLabelText('What did you eat?')).toBeInTheDocument()
})

it('starts a hand entry with the words already typed', async () => {
  renderSheet()
  fireEvent.change(await screen.findByLabelText('What did you eat?'), {
    target: { value: ' Apple ' },
  })
  fireEvent.click(screen.getByRole('button', { name: 'Enter by hand' }))
  expect(screen.getByLabelText('Food')).toHaveValue('Apple')
})

const withPhoto = (takenAt: Date | null) => {
  picked()
  photo.takenAt = takenAt
  photo.thumbnail.mockReturnValue({ mimeType: 'image/jpeg', base64: 'dGh1bWI=' })
}

it('has one button for photos, which takes a single one where several have nowhere to go', async () => {
  renderSheet()
  expect(await screen.findByRole('button', { name: 'Photo' })).toBeInTheDocument()
  const input = screen.getByLabelText('Meal photo')
  expect(input).not.toHaveAttribute('multiple')
  const file = new File(['a'], 'a.jpg')
  fireEvent.change(input, { target: { files: [file] } })
  expect(photo.pick).toHaveBeenCalledWith(file)
})

it('hands several photos over, keeps one here, and keeps the words typed', async () => {
  const onOpenChange = vi.fn()
  const onPickSeveral = vi.fn()
  render(
    <MacrosStore start="empty">
      <MacrosLogSheet
        open
        onOpenChange={onOpenChange}
        dateKey="2026-12-12"
        onPickSeveral={onPickSeveral}
      />
    </MacrosStore>,
  )
  const words = await screen.findByLabelText('What did you eat?')
  fireEvent.change(words, { target: { value: 'laksa' } })
  const files = [new File(['a'], 'a.jpg'), new File(['b'], 'b.jpg')]
  fireEvent.change(screen.getByLabelText('Meal photo'), { target: { files: [files[0]] } })
  expect(photo.pick).toHaveBeenCalledWith(files[0])
  expect(onPickSeveral).not.toHaveBeenCalled()
  fireEvent.change(screen.getByLabelText('Meal photo'), { target: { files } })
  expect(onPickSeveral).toHaveBeenCalledWith(files)
  expect(onOpenChange).toHaveBeenCalledWith(false)
  expect(words).toHaveValue('laksa')
})

it('keeps the meal photo with the entry, for the gallery', async () => {
  withPhoto(null)
  renderSheet()
  expect(await screen.findByText(/keep your hand in the photo/)).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Enter by hand' }))
  fireEvent.change(screen.getByLabelText('Food'), { target: { value: 'Toast' } })
  fireEvent.change(screen.getByLabelText(/Calories/), { target: { value: '200' } })
  fireEvent.click(screen.getByRole('button', { name: 'Save' }))
  expect(await screen.findByText('Toast · 200 · manual · with photo')).toBeInTheDocument()
})

it('logs a photo from another day on that day when asked, at the time it was taken', async () => {
  withPhoto(new Date(2026, 11, 10, 13, 15))
  renderSheet('2026-12-12')
  expect(await screen.findByText(/Taken on Thu, 10 Dec at 1:15/)).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Log on Thu, 10 Dec' }))
  expect(screen.getByText('Logging on Thu, 10 Dec.')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Enter by hand' }))
  expect(screen.getByRole('button', { name: 'Lunch' })).toHaveAttribute('aria-pressed', 'true')
  fireEvent.change(screen.getByLabelText('Food'), { target: { value: 'Wanton mee' } })
  fireEvent.click(screen.getByRole('button', { name: 'Save' }))
  await vi.waitFor(() => expect(toast).toHaveBeenCalledWith('Logged Wanton mee'))
  // Saved on the 10th, so today's list stays empty.
  expect(screen.getByRole('list', { name: 'Logged', hidden: true })).toBeEmptyDOMElement()
})

it('keeps the day the sheet was opened for when told to', async () => {
  withPhoto(new Date(2026, 11, 10, 13, 15))
  renderSheet('2026-12-12')
  fireEvent.click(await screen.findByRole('button', { name: 'Keep Today' }))
  expect(screen.queryByText(/Taken on/)).not.toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Enter by hand' }))
  fireEvent.change(screen.getByLabelText('Food'), { target: { value: 'Wanton mee' } })
  fireEvent.click(screen.getByRole('button', { name: 'Save' }))
  expect(await screen.findByText(/Wanton mee · 0 · manual/)).toBeInTheDocument()
})

it('does not ask about a photo taken on the day being logged, or too long ago', async () => {
  withPhoto(new Date(2026, 11, 12, 9))
  const { unmount } = render(
    <MacrosStore start="empty">
      <MacrosLogSheet open onOpenChange={() => {}} dateKey="2026-12-12" />
    </MacrosStore>,
  )
  expect(await screen.findByText(/keep your hand in the photo/)).toBeInTheDocument()
  expect(screen.queryByText(/Taken/)).not.toBeInTheDocument()
  unmount()
  withPhoto(new Date(2026, 5, 1, 9))
  renderSheet()
  expect(await screen.findByText(/keep your hand in the photo/)).toBeInTheDocument()
  expect(screen.queryByText(/Taken/)).not.toBeInTheDocument()
})
