import { act, renderHook } from '@testing-library/react'
import type { ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createCalendarMocks } from '../../server/calendar.container'
import { CalendarTestStore } from '../calendar-test-store.component'
import { useCalendarDelete } from './use-calendar-delete.hook'
import { useCalendarStore } from './use-calendar-store.hook'

const toast = vi.hoisted(() => vi.fn())
vi.mock('@/lib/ui/toast', () => ({ toast }))

const now = new Date(2026, 7, 10, 12)

const renderDelete = () =>
  renderHook(() => ({ remove: useCalendarDelete(), store: useCalendarStore() }), {
    wrapper: ({ children }: { children: ReactNode }) => (
      <CalendarTestStore data={createCalendarMocks(now)} now={now}>
        {children}
      </CalendarTestStore>
    ),
  })

type ToastOptions = { action: { label: string; onClick: () => void } }

const lastUndo = () => {
  const options = toast.mock.lastCall?.[1] as ToastOptions | undefined
  if (!options) throw new Error('No toast was shown')
  return options.action
}

describe('useCalendarDelete', () => {
  beforeEach(() => toast.mockClear())

  it('removes the event and names it in the toast', () => {
    const { result } = renderDelete()
    act(() => result.current.remove(['mock-dentist']))

    expect(result.current.store.data.events.some((event) => event.id === 'mock-dentist')).toBe(
      false,
    )
    expect(toast).toHaveBeenCalledWith('Deleted dentist', expect.anything())
  })

  it('counts the events when several go at once', () => {
    const { result } = renderDelete()
    act(() => result.current.remove(['mock-dentist', 'mock-gym']))
    expect(toast).toHaveBeenCalledWith('Deleted 2 events', expect.anything())
  })

  it('puts the events back on Undo', () => {
    const { result } = renderDelete()
    const before = result.current.store.data.events.length
    act(() => result.current.remove(['mock-dentist', 'mock-gym']))

    const undo = lastUndo()
    expect(undo.label).toBe('Undo')
    act(() => undo.onClick())
    expect(result.current.store.data.events).toHaveLength(before)
  })

  it('does nothing for an id that is not on the calendar', () => {
    const { result } = renderDelete()
    act(() => result.current.remove(['nope']))
    expect(toast).not.toHaveBeenCalled()
  })
})
