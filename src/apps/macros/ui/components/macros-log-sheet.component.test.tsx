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
  isReading: false,
  error: null as string | null,
  pick: vi.fn(),
  clear: vi.fn(),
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
}

beforeAll(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 11, 12, 20))
})
afterAll(() => vi.useRealTimers())
beforeEach(() => {
  vi.clearAllMocks()
  Object.assign(photo, { preview: null, photo: null, isReading: false, error: null })
})

/** Lists what was logged on a day, so a test can see where a save went. */
const DayList = ({ dateKey }: { dateKey: string }) => {
  const { data } = useMacrosStore()
  return (
    <ul aria-label="Logged">
      {data.entries
        .filter((entry) => entry.eatenOn === dateKey)
        .map((entry) => (
          <li
            key={entry.id}
          >{`${entry.name} · ${entry.nutrition.calories} · ${entry.estimateSource}`}</li>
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
  photo.preview = 'blob:meal'
  photo.photo = { mimeType: 'image/jpeg', base64: 'abc' }
  vi.mocked(estimateMealAction).mockResolvedValue({ ok: true, value: ESTIMATE })
  renderSheet()
  expect(await screen.findByAltText('Your meal photo')).toHaveAttribute('src', 'blob:meal')
  fireEvent.click(screen.getByRole('button', { name: 'Count it with AI' }))
  expect(await screen.findByText(/Mee goreng · about 650 kcal/)).toBeInTheDocument()
  expect(estimateMealAction).toHaveBeenCalledWith({ text: '', photo: photo.photo })
  expect(screen.getByText(/Likely 550 to 780\. Was there an egg on top\?/)).toBeInTheDocument()
})

it('waits for the photo to be read before counting', async () => {
  photo.preview = 'blob:meal'
  photo.isReading = true
  renderSheet()
  expect(await screen.findByRole('button', { name: 'Count it with AI' })).toBeDisabled()
})

it('removes a picked photo', async () => {
  photo.preview = 'blob:meal'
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
  expect(await screen.findByText('Mee goreng · 650 · ai')).toBeInTheDocument()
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
