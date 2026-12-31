import { fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { afterAll, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { toast } from '@/lib/ui/toast'
import { estimateMealAction } from '../../server/macros.actions'
import { useMacrosStore } from '../hooks/use-macros-store.hook'
import { MacrosEntrySheet } from './macros-entry-sheet.component'
import { MacrosStore } from './macros-store.component'

vi.mock('@/lib/ui/toast', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }))
vi.mock('../../server/macros.actions', () => ({ estimateMealAction: vi.fn() }))

/** The photo hook, set by each test: no new photo unless one is picked. */
const photo = vi.hoisted(() => ({
  preview: null as string | null,
  photo: null as { mimeType: 'image/jpeg'; base64: string } | null,
  size: null as { width: number; height: number } | null,
  crop: null as { x: number; y: number; size: number } | null,
  cropSource: 'centre' as const,
  takenAt: null,
  isReading: false,
  error: null,
  pick: vi.fn(),
  clear: vi.fn(),
  frameFood: vi.fn(),
  setCrop: vi.fn(),
  thumbnail: vi.fn((): { mimeType: 'image/jpeg'; base64: string } | null => null),
}))
vi.mock('../hooks/use-macros-photo.hook', () => ({ useMacrosPhoto: () => photo }))

beforeAll(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 11, 12, 20))
})
afterAll(() => vi.useRealTimers())
beforeEach(() => {
  vi.clearAllMocks()
  Object.assign(photo, { preview: null, photo: null, size: null, crop: null })
  photo.thumbnail.mockReturnValue(null)
})

/** Opens the sheet on today's chicken rice and lists today's foods. */
const Harness = () => {
  const { data } = useMacrosStore()
  const [openId, setOpenId] = useState<string | null>('mock-2026-12-12-1')
  const entry = data.entries.find((item) => item.id === openId) ?? null
  return (
    <>
      <MacrosEntrySheet entry={entry} onClose={() => setOpenId(null)} />
      <ul aria-label="Today">
        {data.entries
          .filter((item) => item.eatenOn === '2026-12-12')
          .map((item) => (
            <li key={item.id}>{`${item.name} · ${item.nutrition.calories}`}</li>
          ))}
      </ul>
    </>
  )
}

const renderSheet = () =>
  render(
    <MacrosStore start="sample">
      <Harness />
    </MacrosStore>,
  )

it('says the numbers came from the AI', async () => {
  renderSheet()
  expect(await screen.findByText('These numbers started as an AI estimate.')).toBeInTheDocument()
  expect(screen.getByLabelText('Food')).toHaveValue('Chicken rice')
})

it('saves a change and closes', async () => {
  renderSheet()
  fireEvent.change(await screen.findByLabelText('Calories (kcal)'), { target: { value: '550' } })
  fireEvent.click(screen.getByRole('button', { name: 'Save' }))
  expect(await screen.findByText('Chicken rice · 550')).toBeInTheDocument()
  expect(toast).toHaveBeenCalledWith('Saved')
  await vi.waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
})

it('deletes with an Undo that puts the food back', async () => {
  renderSheet()
  fireEvent.click(await screen.findByRole('button', { name: 'Delete' }))
  await vi.waitFor(() => expect(screen.queryByText('Chicken rice · 610')).not.toBeInTheDocument())
  const [message, options] = vi.mocked(toast).mock.calls[0] ?? []
  expect(message).toBe('Deleted Chicken rice')
  const action = (options as unknown as { action: { label: string; onClick: () => void } }).action
  expect(action.label).toBe('Undo')
  action.onClick()
  expect(await screen.findByText('Chicken rice · 610')).toBeInTheDocument()
  expect(toast).toHaveBeenCalledWith('Put back')
})

it('shows nothing with no food picked', () => {
  render(
    <MacrosStore start="empty">
      <MacrosEntrySheet entry={null} onClose={vi.fn()} />
    </MacrosStore>,
  )
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
})

it('logs the same food again today, then closes', async () => {
  renderSheet()
  fireEvent.click(await screen.findByRole('button', { name: 'Log again today' }))
  await vi.waitFor(() => expect(toast).toHaveBeenCalledWith('Logged Chicken rice again today'))
  expect(screen.getAllByText(/^Chicken rice · /)).toHaveLength(2)
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
})

it('brings back the % eaten slider and refills the numbers from it', async () => {
  renderSheet()
  const slider = await screen.findByRole('slider', { name: 'How much did you eat?' })
  expect(slider).toHaveValue('100')
  fireEvent.change(screen.getByLabelText('Food'), { target: { value: 'Chicken rice, half' } })
  fireEvent.change(slider, { target: { value: '50' } })
  expect(screen.getByLabelText('Calories (kcal)')).toHaveValue(305)
  expect(screen.getByLabelText('Food')).toHaveValue('Chicken rice, half')
  fireEvent.click(screen.getByRole('button', { name: 'Save' }))
  expect(await screen.findByText('Chicken rice, half · 305')).toBeInTheDocument()
})

it('counts the food again with AI, filling the numbers in at all of it', async () => {
  vi.mocked(estimateMealAction).mockResolvedValue({
    ok: true,
    value: {
      isFood: true,
      name: 'Chicken rice',
      items: [],
      nutrition: { calories: 700, proteinG: 35, carbsG: 80, fatG: 25 },
      caloriesLow: 600,
      caloriesHigh: 800,
      confidence: 'high',
      checkTip: '',
      foodBox: null,
    },
  })
  renderSheet()
  fireEvent.change(await screen.findByRole('slider', { name: 'How much did you eat?' }), {
    target: { value: '60' },
  })
  fireEvent.click(screen.getByRole('button', { name: 'Count again with AI' }))
  await vi.waitFor(() => expect(screen.getByLabelText('Calories (kcal)')).toHaveValue(700))
  expect(estimateMealAction).toHaveBeenCalledWith({ text: 'Chicken rice', photo: null })
  expect(screen.getByRole('slider', { name: 'How much did you eat?' })).toHaveValue('100')
})

it('adds a photo to a meal logged without one, from the camera or the photos', async () => {
  renderSheet()
  fireEvent.click(await screen.findByRole('button', { name: 'Add a photo' }))
  expect(screen.getByRole('button', { name: 'Take photo' })).toBeInTheDocument()
  expect(screen.getByLabelText('Meal photo from your photos')).not.toHaveAttribute('capture')
  const file = new File(['x'], 'meal.jpg', { type: 'image/jpeg' })
  fireEvent.change(screen.getByLabelText('Meal photo from your photos'), {
    target: { files: [file] },
  })
  expect(photo.pick).toHaveBeenCalledWith(file)
})

it('saves the new square as the thumbnail, and cancels a photo change', async () => {
  Object.assign(photo, {
    preview: 'blob:new',
    photo: { mimeType: 'image/jpeg', base64: 'big' },
    size: { width: 4000, height: 3000 },
    crop: { size: 3000, x: 500, y: 0 },
  })
  photo.thumbnail.mockReturnValue({ mimeType: 'image/jpeg', base64: 'dGh1bWI=' })
  renderSheet()
  expect(await screen.findByRole('button', { name: 'Count the new photo with AI' })).toBeEnabled()
  expect(screen.getByRole('button', { name: 'Adjust thumbnail' })).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Save' }))
  await vi.waitFor(() => expect(toast).toHaveBeenCalledWith('Saved'))
  expect(photo.thumbnail).toHaveBeenCalled()
})

it('logs the food again once, however often it is tapped', async () => {
  render(
    <MacrosStore start="sample">
      <Harness />
    </MacrosStore>,
  )
  const again = await screen.findByRole('button', { name: 'Log again today' })
  // Foods logged, not the parts listed in the sheet.
  const logged = () =>
    screen
      .getAllByRole('listitem', { hidden: true })
      .filter((item) => !item.closest('[role="dialog"]'))
  const before = logged().length
  fireEvent.click(again)
  fireEvent.click(again)
  await vi.waitFor(() => expect(toast).toHaveBeenCalled())
  expect(logged()).toHaveLength(before + 1)
})
