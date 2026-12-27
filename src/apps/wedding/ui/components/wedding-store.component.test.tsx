import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterAll, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { toast } from '@/lib/ui/toast'
import { getWeddingOverviewAction, setTodoDoneAction } from '../../server/wedding.actions'
import { createMockWeddingContainer } from '../../server/wedding.container'
import { useWeddingStore } from '../hooks/use-wedding-store.hook'
import { createMockWeddingClient, WeddingStore } from './wedding-store.component'

vi.mock('@/lib/ui/toast', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }))
vi.mock('../../server/wedding.actions', () => ({
  getWeddingOverviewAction: vi.fn(),
  setTodoDoneAction: vi.fn(),
}))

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

it('moves on to the next day when the planner was left open overnight', async () => {
  renderStore()
  expect(await screen.findByText('Today 2030-01-15')).toBeInTheDocument()
  vi.setSystemTime(new Date(2030, 0, 16, 8))
  act(() => document.dispatchEvent(new Event('visibilitychange')))
  expect(screen.getByText('Today 2030-01-16')).toBeInTheDocument()
  vi.setSystemTime(new Date(2030, 0, 15, 9))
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

it('reads and changes the planner through the server on the database', async () => {
  const overview = await createMockWeddingContainer('sample', new Date()).getOverview()
  vi.mocked(getWeddingOverviewAction).mockResolvedValue({ ok: true, value: overview })
  vi.mocked(setTodoDoneAction).mockResolvedValue({ ok: false, error: 'signed-out' })
  const Done = () => {
    const { data, run, restart } = useWeddingStore()
    return (
      <>
        <p>{`${data.todos.length} to-dos`}</p>
        <p>{restart ? 'Can restart' : 'Saved for real'}</p>
        <button onClick={() => void run((app) => app.setTodoDone({ id: 'todo-4', isDone: true }))}>
          Tick
        </button>
      </>
    )
  }
  render(
    <WeddingStore start="database">
      <Done />
    </WeddingStore>,
  )
  expect(await screen.findByText('7 to-dos')).toBeInTheDocument()
  expect(screen.getByText('Saved for real')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Tick' }))
  await vi.waitFor(() =>
    expect(toast.error).toHaveBeenCalledWith('Sign in again to keep planning.'),
  )
  expect(setTodoDoneAction).toHaveBeenCalledWith({ id: 'todo-4', isDone: true })
})

it('says why the planner could not load from the database', async () => {
  vi.mocked(getWeddingOverviewAction).mockResolvedValue({ ok: false, error: 'no-household' })
  render(
    <WeddingStore start="database">
      <Probe />
    </WeddingStore>,
  )
  expect(await screen.findByText('The planner could not load')).toBeInTheDocument()
  expect(
    screen.getByText('Your account is not in a household yet, so nothing can be saved.'),
  ).toBeInTheDocument()
})

it('starts ready with initial data and makes no load call', async () => {
  const overview = await createMockWeddingContainer('sample', new Date()).getOverview()
  render(
    <WeddingStore start="database" initial={overview}>
      <Probe />
    </WeddingStore>,
  )
  expect(screen.getByText('7 to-dos')).toBeInTheDocument()
  expect(screen.getByText('Today 2030-01-15')).toBeInTheDocument()
  await Promise.resolve()
  expect(getWeddingOverviewAction).not.toHaveBeenCalled()
})

it('loads from the browser when initial is null', async () => {
  const overview = await createMockWeddingContainer('sample', new Date()).getOverview()
  vi.mocked(getWeddingOverviewAction).mockResolvedValue({ ok: true, value: overview })
  render(
    <WeddingStore start="database" initial={null}>
      <Probe />
    </WeddingStore>,
  )
  expect(screen.getByRole('status')).toBeInTheDocument()
  expect(await screen.findByText('7 to-dos')).toBeInTheDocument()
  expect(getWeddingOverviewAction).toHaveBeenCalledTimes(1)
})
