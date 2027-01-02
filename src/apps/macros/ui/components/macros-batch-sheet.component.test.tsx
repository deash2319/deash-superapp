import { fireEvent, render, screen, within } from '@testing-library/react'
import { afterAll, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { toast } from '@/lib/ui/toast'
import type { BatchRow } from '../hooks/use-macros-photo-batch.hook'
import { useMacrosStore } from '../hooks/use-macros-store.hook'
import { MacrosBatchSheet } from './macros-batch-sheet.component'
import { MacrosStore } from './macros-store.component'

const batch = vi.hoisted(() => ({
  rows: [] as BatchRow[],
  ready: [] as BatchRow[],
  isBusy: false,
  isFull: false,
  skipped: 0,
  add: vi.fn(),
  retry: vi.fn(),
  remove: vi.fn(),
  edit: vi.fn(),
  thumbnail: vi.fn(() => null),
  clear: vi.fn(),
}))
vi.mock('../hooks/use-macros-photo-batch.hook', () => ({ useMacrosPhotoBatch: () => batch }))
vi.mock('../../server/macros.actions', () => ({ estimateMealAction: vi.fn() }))
vi.mock('@/lib/ui/toast', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }))

const readyRow = (key: string, name: string, eatenOn = '2026-12-12'): BatchRow => ({
  key,
  preview: `blob:${key}`,
  status: 'ready',
  values: {
    name,
    meal: 'lunch',
    nutrition: { calories: 500, proteinG: 20, carbsG: 60, fatG: 15 },
    note: '',
  },
  eatenOn,
  eatenAt: new Date(2026, 11, 12, 12, 30),
  confidence: 'medium',
  parts: null,
  error: null,
})

const setRows = (rows: BatchRow[]) => {
  batch.rows = rows
  batch.ready = rows.filter((row) => row.status === 'ready')
}

const Logged = () => {
  const { data } = useMacrosStore()
  return (
    <ul aria-label="Logged">
      {data.entries.map((entry) => (
        <li key={entry.id}>{`${entry.name} · ${entry.meal} · ${entry.estimateSource}`}</li>
      ))}
    </ul>
  )
}

const renderSheet = (onOpenChange = vi.fn()) => {
  render(
    <MacrosStore start="empty">
      <MacrosBatchSheet open onOpenChange={onOpenChange} dateKey="2026-12-12" />
      <Logged />
    </MacrosStore>,
  )
  return onOpenChange
}

beforeAll(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 11, 12, 20))
})
afterAll(() => vi.useRealTimers())
beforeEach(() => {
  vi.clearAllMocks()
  setRows([])
  batch.isBusy = false
  batch.isFull = false
  batch.skipped = 0
})

it('counts the photos picked on the log sheet, once', async () => {
  const photos = [new File(['a'], 'a.jpg'), new File(['b'], 'b.jpg')]
  const sheet = () => (
    <MacrosStore start="empty">
      <MacrosBatchSheet open onOpenChange={vi.fn()} dateKey="2026-12-12" photos={photos} />
    </MacrosStore>
  )
  const { rerender } = render(sheet())
  expect(await screen.findByRole('dialog', { name: 'Check your meals' })).toBeInTheDocument()
  rerender(sheet())
  expect(batch.add).toHaveBeenCalledExactlyOnceWith(photos)
})

it('offers to choose photos again when none are left', async () => {
  renderSheet()
  expect(await screen.findByRole('button', { name: 'Choose photos' })).toBeInTheDocument()
  const input = screen.getByLabelText('Meal photos from your photos')
  expect(input).toHaveAttribute('multiple')
  const files = [new File(['a'], 'a.jpg'), new File(['b'], 'b.jpg')]
  fireEvent.change(input, { target: { files } })
  expect(batch.add).toHaveBeenCalledWith(files)
})

it('shows each photo: counted ones with name and kcal, others waiting or failed', async () => {
  setRows([
    readyRow('a', 'Chicken rice'),
    { ...readyRow('b', ''), status: 'counting', values: null },
    { ...readyRow('c', ''), status: 'failed', values: null, error: 'The AI is busy.' },
  ])
  batch.isBusy = true
  renderSheet()
  const list = await screen.findByRole('list', { name: 'Photos to log' })
  expect(within(list).getByText('Chicken rice')).toBeInTheDocument()
  expect(within(list).getByText('500 kcal')).toBeInTheDocument()
  expect(within(list).getByText('Counting…')).toBeInTheDocument()
  expect(within(list).getByRole('alert')).toHaveTextContent('The AI is busy.')
  // Saving waits until every photo is counted.
  expect(screen.getByRole('button', { name: 'Save all (1)' })).toBeDisabled()
  fireEvent.click(within(list).getByRole('button', { name: 'Try again' }))
  expect(batch.retry).toHaveBeenCalledWith(expect.objectContaining({ key: 'c' }))
})

it('changes the meal, and opens More to adjust the numbers', async () => {
  const row = readyRow('a', 'Chicken rice')
  setRows([row])
  renderSheet()
  fireEvent.change(await screen.findByLabelText('Meal for Chicken rice'), {
    target: { value: 'dinner' },
  })
  expect(batch.edit).toHaveBeenCalledWith('a', { ...row.values, meal: 'dinner' })
  fireEvent.click(screen.getByRole('button', { name: 'More about Chicken rice' }))
  fireEvent.change(screen.getByLabelText(/Calories/), { target: { value: '650' } })
  fireEvent.click(screen.getByRole('button', { name: 'Done' }))
  expect(batch.edit).toHaveBeenLastCalledWith(
    'a',
    expect.objectContaining({ nutrition: expect.objectContaining({ calories: 650 }) }),
  )
})

it('saves every counted photo as an AI entry and closes', async () => {
  setRows([readyRow('a', 'Chicken rice'), readyRow('b', 'Kopi')])
  const onOpenChange = renderSheet()
  fireEvent.click(await screen.findByRole('button', { name: 'Save all (2)' }))
  const logged = screen.getByRole('list', { name: 'Logged', hidden: true })
  await vi.waitFor(() =>
    expect(within(logged).getAllByRole('listitem', { hidden: true })).toHaveLength(2),
  )
  expect(logged).toHaveTextContent('Chicken rice · lunch · ai')
  expect(batch.remove).toHaveBeenCalledWith('a')
  expect(batch.remove).toHaveBeenCalledWith('b')
  expect(toast).toHaveBeenCalledWith('Logged 2 meals')
  expect(onOpenChange).toHaveBeenCalledWith(false)
})

it('says how many photos were left out over the limit', async () => {
  setRows([readyRow('a', 'Chicken rice')])
  batch.skipped = 3
  renderSheet()
  expect(await screen.findByText('3 left out: 10 photos at a time.')).toBeInTheDocument()
})

it('removes a photo', async () => {
  setRows([readyRow('a', 'Chicken rice')])
  renderSheet()
  fireEvent.click(await screen.findByRole('button', { name: 'Remove Chicken rice' }))
  expect(batch.remove).toHaveBeenCalledWith('a')
})
