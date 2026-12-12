import { fireEvent, render, screen } from '@testing-library/react'
import { afterAll, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { toast } from '@/lib/ui/toast'
import { useMacrosStore } from '../hooks/use-macros-store.hook'
import { MacrosStore } from './macros-store.component'

vi.mock('@/lib/ui/toast', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }))

beforeAll(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 11, 12, 20))
})
afterAll(() => vi.useRealTimers())
beforeEach(() => vi.clearAllMocks())

const Probe = () => {
  const { data, run, restart } = useMacrosStore()
  return (
    <>
      <p>{`${data.entries.length} foods`}</p>
      <button onClick={() => void run((app) => app.deleteFoodEntry('no-such-food'))}>
        Bad delete
      </button>
      <button onClick={() => void run((app) => app.deleteFoodEntry('mock-2026-12-12-0'), 'Gone')}>
        Good delete
      </button>
      <button onClick={() => restart('empty')}>Empty</button>
      <button onClick={() => restart('sample')}>Sample</button>
    </>
  )
}

const renderStore = () =>
  render(
    <MacrosStore start="sample">
      <Probe />
    </MacrosStore>,
  )

it('loads the sample data before showing the screens', async () => {
  renderStore()
  expect(await screen.findByText(/^\d+ foods$/)).toBeInTheDocument()
})

it('refreshes after a change and says it worked', async () => {
  renderStore()
  const before = Number((await screen.findByText(/foods$/)).textContent?.split(' ')[0])
  fireEvent.click(screen.getByRole('button', { name: 'Good delete' }))
  expect(await screen.findByText(`${before - 1} foods`)).toBeInTheDocument()
  expect(toast).toHaveBeenCalledWith('Gone')
})

it('says what went wrong when a change fails', async () => {
  renderStore()
  fireEvent.click(await screen.findByRole('button', { name: 'Bad delete' }))
  await vi.waitFor(() => expect(toast.error).toHaveBeenCalledWith('That food is gone. Try again.'))
})

it('starts again from nothing or from the sample', async () => {
  renderStore()
  fireEvent.click(await screen.findByRole('button', { name: 'Empty' }))
  expect(await screen.findByText('0 foods')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Sample' }))
  expect(await screen.findByText(/^[1-9]\d* foods$/)).toBeInTheDocument()
})
