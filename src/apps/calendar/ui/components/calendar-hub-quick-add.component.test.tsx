import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { interpretQuickTextAction } from '../../server/calendar.actions'
import { createCalendarMocks, createMockCalendarContainer } from '../../server/calendar.container'
import { CalendarHubQuickAdd } from './calendar-hub-quick-add.component'

const router = vi.hoisted(() => ({ refresh: vi.fn() }))
vi.mock('next/navigation', () => ({ useRouter: () => router }))
vi.mock('../../server/calendar.actions', () => ({ interpretQuickTextAction: vi.fn() }))

const now = new Date()
const setup = () => {
  const backend = createMockCalendarContainer('sample', now)
  const addEvent = vi.fn(backend.addEvent)
  render(
    <CalendarHubQuickAdd initial={createCalendarMocks(now)} backend={{ ...backend, addEvent }} />,
  )
  return { addEvent, box: screen.getByLabelText('Add or cancel an event') }
}

beforeEach(() => {
  router.refresh.mockClear()
  vi.mocked(interpretQuickTextAction).mockReset()
})

describe('CalendarHubQuickAdd', () => {
  it('adds a plain line, then has the other widgets read again', async () => {
    const { addEvent, box } = setup()
    await userEvent.type(box, 'board games tomorrow 8pm')
    await userEvent.click(screen.getByRole('button', { name: 'Add' }))
    await waitFor(() => expect(router.refresh).toHaveBeenCalledOnce())
    expect(addEvent.mock.calls[0]?.[0].draft.title).toBe('board games')
    expect(interpretQuickTextAction).not.toHaveBeenCalled()
  })

  it('reads the calendar again on return, not by itself, and keeps what is typed', async () => {
    vi.useFakeTimers()
    try {
      const backend = createMockCalendarContainer('sample', now)
      const load = vi.spyOn(backend, 'load')
      render(<CalendarHubQuickAdd initial={createCalendarMocks(now)} backend={backend} />)
      const box = screen.getByLabelText('Add or cancel an event')
      fireEvent.change(box, { target: { value: 'dinner fri' } })
      await act(() => vi.advanceTimersByTimeAsync(600_000))
      expect(load).not.toHaveBeenCalled()
      await act(async () => void document.dispatchEvent(new Event('visibilitychange')))
      expect(load).toHaveBeenCalledOnce()
      expect(box).toHaveValue('dinner fri')
    } finally {
      vi.useRealTimers()
    }
  })

  it('asks Calendar’s own AI about the rest, and changes nothing by itself', async () => {
    vi.mocked(interpretQuickTextAction).mockResolvedValue({ ok: false, error: 'busy' })
    const { addEvent, box } = setup()
    await userEvent.type(box, 'when is our next dinner?')
    await userEvent.click(screen.getByRole('button', { name: 'Ask' }))
    expect(interpretQuickTextAction).toHaveBeenCalledOnce()
    expect(addEvent).not.toHaveBeenCalled()
    expect(router.refresh).not.toHaveBeenCalled()
  })
})
