import { act, renderHook } from '@testing-library/react'
import type { ReactNode } from 'react'
import { beforeEach, expect, it, vi } from 'vitest'
import { dateKey } from '../../domain/calendar-day.entity'
import { createCalendarMocks } from '../../server/calendar.container'
import { CalendarTestStore } from '../calendar-test-store.component'
import { useCalendarWeek } from './use-calendar-week.hook'

vi.mock('next/navigation', () => import('../../../../../test/next-navigation'))

// Wednesday 12 August 2026.
const now = new Date(2026, 7, 12, 12)

const renderWeek = (address = '') => {
  window.history.replaceState(null, '', `/calendar/week${address}`)
  return renderHook(() => useCalendarWeek(), {
    wrapper: ({ children }: { children: ReactNode }) => (
      <CalendarTestStore data={createCalendarMocks(now)} now={now}>
        {children}
      </CalendarTestStore>
    ),
  }).result
}

const ends = (days: readonly Date[]) => [days[0], days.at(-1)].map((day) => day && dateKey(day))

beforeEach(() => vi.clearAllMocks())

it('is seven days from today on the phone, and the Monday week around them on a laptop', () => {
  const week = renderWeek()
  expect(ends(week.current.days)).toEqual(['2026-08-12', '2026-08-18'])
  expect(ends(week.current.week)).toEqual(['2026-08-10', '2026-08-16'])
  expect(week.current.isFromToday).toBe(true)
})

it('keeps the week in the address, so Back and a link work', () => {
  const week = renderWeek()
  act(() => week.current.move(1))
  expect(window.location.search).toBe('?week=2026-08-19')
  expect(ends(week.current.week)).toEqual(['2026-08-17', '2026-08-23'])
  act(() => week.current.move(-1))
  expect(window.location.search).toBe('')
  act(() => week.current.move(-1))
  expect(ends(week.current.days)).toEqual(['2026-08-05', '2026-08-11'])
  act(() => week.current.goToToday())
  expect(window.location.search).toBe('')
  expect(week.current.isFromToday).toBe(true)
})

it('opens on the week in the address, and on this one when that is not a day', () => {
  expect(ends(renderWeek('?week=2027-01-01').current.week)).toEqual(['2026-12-28', '2027-01-03'])
  expect(ends(renderWeek('?week=soon').current.days)).toEqual(['2026-08-12', '2026-08-18'])
})

it('puts the day beside the week away when another week comes', () => {
  const week = renderWeek()
  act(() => week.current.openDay(new Date(2026, 7, 13)))
  expect(week.current.openedDay).toEqual(new Date(2026, 7, 13))
  act(() => week.current.move(1))
  expect(week.current.openedDay).toBeNull()
})

it('shows where a new event would go while its form is open', () => {
  const week = renderWeek()
  expect(week.current.draft).toBeNull()
  const slot = { startsAt: new Date(2026, 7, 13, 19), endsAt: new Date(2026, 7, 13, 20) }
  act(() => week.current.panel.onAdd(slot))
  expect(week.current.draft).toMatchObject(slot)
  act(() => week.current.panel.editor.set('startTime', '20:00'))
  expect(week.current.draft).toMatchObject({ endsAt: new Date(2026, 7, 13, 21) })
  act(() => week.current.panel.editor.set('when', 'allday'))
  expect(week.current.draft).toMatchObject({ isAllDay: true })
})
