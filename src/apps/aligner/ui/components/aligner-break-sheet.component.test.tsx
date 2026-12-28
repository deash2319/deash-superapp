import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { useAlignerStore } from '../hooks/use-aligner-store.hook'
import { AlignerBreakSheet, type BreakSheetTarget } from './aligner-break-sheet.component'
import { AlignerStore } from './aligner-store.component'

const toast = vi.hoisted(() => Object.assign(vi.fn(), { error: vi.fn() }))
vi.mock('@/lib/ui/toast', () => ({ toast }))

const BreakCount = () => <p>{useAlignerStore().data.breaks.length} breaks</p>

const yesterday = (hour: number) => {
  const day = new Date()
  day.setDate(day.getDate() - 1)
  day.setHours(hour, 0, 0, 0)
  return day
}

const newBreak: BreakSheetTarget = { id: null, startedAt: yesterday(9), endedAt: yesterday(10) }

const renderSheet = async (target: BreakSheetTarget) => {
  const onClose = vi.fn()
  render(
    <AlignerStore start="sample">
      <BreakCount />
      <AlignerBreakSheet target={target} onClose={onClose} />
    </AlignerStore>,
  )
  const count = Number((await screen.findByText(/breaks$/)).textContent?.split(' ')[0])
  return { onClose, count }
}

const input = (name: string) => document.querySelector<HTMLInputElement>(`input[name="${name}"]`)!

beforeEach(() => {
  toast.mockClear()
})

afterEach(() => {
  vi.restoreAllMocks()
})

it('starts from the suggested times', async () => {
  await renderSheet(newBreak)
  expect(screen.getByRole('dialog', { name: 'Add past entry' })).toBeInTheDocument()
  expect(input('fromTime')).toHaveValue('09:00')
  expect(input('toTime')).toHaveValue('10:00')
})

it('adds a missed time out', async () => {
  const { onClose, count } = await renderSheet(newBreak)
  fireEvent.click(screen.getByRole('button', { name: 'Save entry' }))
  expect(await screen.findByText(`${count + 1} breaks`)).toBeInTheDocument()
  expect(toast).toHaveBeenCalledWith('Saved')
  expect(onClose).toHaveBeenCalled()
})

it('needs back in to be after the time out', async () => {
  const { onClose } = await renderSheet(newBreak)
  fireEvent.change(input('toTime'), { target: { value: '08:00' } })
  fireEvent.click(screen.getByRole('button', { name: 'Save entry' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('Back in needs to be after')
  expect(onClose).not.toHaveBeenCalled()
})

it('needs every date and time filled in', async () => {
  await renderSheet(newBreak)
  fireEvent.change(input('fromDate'), { target: { value: '' } })
  fireEvent.click(screen.getByRole('button', { name: 'Save entry' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('Please fill in both dates and times.')
})

it('asks before saving a time out longer than a day, and keeps it out on a no', async () => {
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
  const { count } = await renderSheet({ ...newBreak, endedAt: new Date() })
  fireEvent.change(input('fromDate'), { target: { value: '2026-01-01' } })
  fireEvent.click(screen.getByRole('button', { name: 'Save entry' }))
  expect(confirm).toHaveBeenCalledWith('This entry is longer than 24 hours. Save it?')
  expect(screen.getByText(`${count} breaks`)).toBeInTheDocument()
})

it('corrects and deletes an existing time out', async () => {
  vi.spyOn(window, 'confirm').mockReturnValue(true)
  const { onClose, count } = await renderSheet({ ...newBreak, id: 'mock-break-3' })
  expect(screen.getByRole('dialog', { name: 'Edit time out' })).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Delete entry' }))
  expect(await screen.findByText(`${count - 1} breaks`)).toBeInTheDocument()
  expect(toast).toHaveBeenCalledWith('Deleted')
  expect(onClose).toHaveBeenCalled()
})

it('offers no delete for a new entry', async () => {
  await renderSheet(newBreak)
  expect(screen.queryByRole('button', { name: 'Delete entry' })).not.toBeInTheDocument()
})
