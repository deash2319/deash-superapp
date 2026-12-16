import { fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { afterAll, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { toast } from '@/lib/ui/toast'
import { useMacrosStore } from '../hooks/use-macros-store.hook'
import { MacrosEntrySheet } from './macros-entry-sheet.component'
import { MacrosStore } from './macros-store.component'

vi.mock('@/lib/ui/toast', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }))

beforeAll(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 11, 12, 20))
})
afterAll(() => vi.useRealTimers())
beforeEach(() => vi.clearAllMocks())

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
