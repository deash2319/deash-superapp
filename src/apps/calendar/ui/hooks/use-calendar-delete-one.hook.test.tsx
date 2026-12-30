import { act, renderHook } from '@testing-library/react'
import type { ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createCalendarMocks } from '../../server/calendar.container'
import { CalendarTestStore } from '../calendar-test-store.component'
import { useCalendarDeleteOne } from './use-calendar-delete-one.hook'
import { useCalendarStore } from './use-calendar-store.hook'

const toast = vi.hoisted(() => vi.fn())
vi.mock('@/lib/ui/toast', () => ({ toast }))

// Monday 10 August 2026, noon.
const now = new Date(2026, 7, 10, 12)

const renderDeleteOne = () =>
  renderHook(() => ({ removeOne: useCalendarDeleteOne(), store: useCalendarStore() }), {
    wrapper: ({ children }: { children: ReactNode }) => (
      <CalendarTestStore data={createCalendarMocks(now)} now={now}>
        {children}
      </CalendarTestStore>
    ),
  })

describe('useCalendarDeleteOne', () => {
  beforeEach(() => toast.mockClear())

  it('takes one day out of the series, names it, and puts it back exactly on Undo', () => {
    const { result } = renderDeleteOne()
    const gym = () => result.current.store.data.events.find((event) => event.id === 'mock-gym')
    const before = gym()
    if (!before) throw new Error('The sample calendar has no gym')

    act(() => result.current.removeOne(before, new Date(2026, 7, 24)))
    expect(gym()?.skippedDates).toEqual(['2026-08-17', '2026-08-24'])
    expect(toast).toHaveBeenCalledWith('Removed gym on Aug 24', expect.anything())

    const { action } = toast.mock.lastCall?.[1] as {
      action: { label: string; onClick: () => void }
    }
    expect(action.label).toBe('Undo')
    act(() => action.onClick())
    expect(gym()).toEqual(before)
  })
})
