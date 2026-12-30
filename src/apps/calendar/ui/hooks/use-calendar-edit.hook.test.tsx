import { act, renderHook } from '@testing-library/react'
import type { ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { draftOf } from '../../domain/calendar-event.entity'
import { createCalendarMocks } from '../../server/calendar.container'
import { CalendarTestStore } from '../calendar-test-store.component'
import { useCalendarEdit } from './use-calendar-edit.hook'
import { useCalendarStore } from './use-calendar-store.hook'

const toast = vi.hoisted(() => vi.fn())
vi.mock('@/lib/ui/toast', () => ({ toast }))

// Monday 10 August 2026, noon.
const now = new Date(2026, 7, 10, 12)

const renderEdit = () =>
  renderHook(() => ({ ...useCalendarEdit(), store: useCalendarStore() }), {
    wrapper: ({ children }: { children: ReactNode }) => (
      <CalendarTestStore data={createCalendarMocks(now)} now={now}>
        {children}
      </CalendarTestStore>
    ),
  })

const undo = () => {
  const options = toast.mock.lastCall?.[1] as { action: { onClick: () => void } }
  act(() => options.action.onClick())
}

describe('useCalendarEdit', () => {
  beforeEach(() => toast.mockClear())

  const setUp = () => {
    const { result } = renderEdit()
    const gym = () => {
      const found = result.current.store.data.events.find((event) => event.id === 'mock-gym')
      if (!found) throw new Error('The sample calendar has no gym')
      return found
    }
    return { result, gym }
  }

  it('saves the change, says so, and gives the old event back on Undo', () => {
    const { result, gym } = setUp()
    const before = gym()
    act(() =>
      result.current.edit(before, { ...draftOf(before), title: 'pilates' }, 'Saved pilates'),
    )
    expect(gym().title).toBe('pilates')
    expect(toast).toHaveBeenCalledWith('Saved pilates', expect.anything())

    undo()
    expect(gym()).toEqual(before)
  })

  it('can wait until the change is kept, and only then shows it', async () => {
    const { result, gym } = setUp()
    const before = gym()
    await act(async () => {
      const answer = await result.current.saveEdit(
        before,
        { ...draftOf(before), title: 'pilates' },
        'Saved pilates',
      )
      expect(answer.ok).toBe(true)
    })
    expect(gym().title).toBe('pilates')
    expect(toast).toHaveBeenCalledWith('Saved pilates', expect.anything())
    undo()
    expect(gym()).toEqual(before)
  })

  it('leaves a day taken out since the change out of the series on Undo', () => {
    const { result, gym } = setUp()
    const before = gym()
    act(() =>
      result.current.edit(before, { ...draftOf(before), title: 'pilates' }, 'Saved pilates'),
    )
    act(() =>
      result.current.store.dispatch({ type: 'skipDay', id: before.id, day: new Date(2026, 7, 24) }),
    )
    undo()
    expect(gym().title).toBe('gym')
    expect(gym().skippedDates).toContain('2026-08-24')
  })
})
