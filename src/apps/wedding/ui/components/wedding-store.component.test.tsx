import { fireEvent, render, screen } from '@testing-library/react'
import { afterAll, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { toast } from '@/lib/ui/toast'
import { useWeddingStore } from '../hooks/use-wedding-store.hook'
import { createMockWeddingClient, WeddingStore } from './wedding-store.component'

vi.mock('@/lib/ui/toast', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }))

beforeAll(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2030, 0, 15, 9))
})
afterAll(() => vi.useRealTimers())
beforeEach(() => {
  vi.clearAllMocks()
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

const Probe = () => {
  const { data, today, run, restart } = useWeddingStore()
  return (
    <>
      <p>{`${data.todos.length} to-dos`}</p>
      <p>{`Today ${today}`}</p>
      <button onClick={() => void run((app) => app.deleteTodo('todo-1'), 'Removed')}>
        Good delete
      </button>
      <button onClick={() => void run((app) => app.deleteTodo('no-such-todo'))}>Bad delete</button>
      <button onClick={() => void run(() => Promise.reject(new Error('offline')))}>Offline</button>
      {restart && <button onClick={() => restart('empty')}>Empty</button>}
    </>
  )
}

const renderStore = () =>
  render(
    <WeddingStore start="sample">
      <Probe />
    </WeddingStore>,
  )

it('loads the sample planner before showing the screens', async () => {
  renderStore()
  expect(screen.getByRole('status')).toHaveTextContent('Loading')
  expect(await screen.findByText('7 to-dos')).toBeInTheDocument()
  expect(screen.getByText('Today 2030-01-15')).toBeInTheDocument()
})

it('refreshes after a change and says it worked', async () => {
  renderStore()
  fireEvent.click(await screen.findByRole('button', { name: 'Good delete' }))
  expect(await screen.findByText('6 to-dos')).toBeInTheDocument()
  expect(toast).toHaveBeenCalledWith('Removed')
})

it('says what went wrong when a change fails', async () => {
  renderStore()
  fireEvent.click(await screen.findByRole('button', { name: 'Bad delete' }))
  await vi.waitFor(() =>
    expect(toast.error).toHaveBeenCalledWith('That is gone already. Try again.'),
  )
})

it('says to check the connection when a call breaks', async () => {
  renderStore()
  fireEvent.click(await screen.findByRole('button', { name: 'Offline' }))
  await vi.waitFor(() =>
    expect(toast.error).toHaveBeenCalledWith(
      'That did not go through. Check your connection and try again.',
    ),
  )
})

it('starts again from nothing', async () => {
  renderStore()
  fireEvent.click(await screen.findByRole('button', { name: 'Empty' }))
  expect(await screen.findByText('0 to-dos')).toBeInTheDocument()
})

it('runs the same use cases on sample data', async () => {
  const client = createMockWeddingClient('sample')
  const overview = await client.getOverview()
  expect(overview.ok && overview.value.invites).toHaveLength(12)
})
