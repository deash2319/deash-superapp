import { act, renderHook } from '@testing-library/react'
import type { ReactNode } from 'react'
import { expect, it } from 'vitest'
import { createCalendarMocks } from '../../server/calendar.container'
import { CalendarTestStore } from '../calendar-test-store.component'
import { useCalendarMonth } from './use-calendar-month.hook'

const now = new Date(2026, 7, 10, 12)

const renderMonth = (address?: string) =>
  renderHook(() => useCalendarMonth(address), {
    wrapper: ({ children }: { children: ReactNode }) => (
      <CalendarTestStore data={createCalendarMocks(now)} now={now}>
        {children}
      </CalendarTestStore>
    ),
  }).result

it('opens on today, with the day put away until it is asked for', () => {
  const month = renderMonth()
  expect(month.current).toMatchObject({ cursor: { year: 2026, month: 7 }, isDayOpen: false })
  act(() => month.current.select(new Date(2026, 7, 12, 9)))
  expect(month.current).toMatchObject({ selected: new Date(2026, 7, 12), isDayOpen: true })
  expect(month.current.events.map(({ event }) => event.title)).toEqual(['dinner date'])
  act(() => month.current.closeDay())
  expect(month.current.isDayOpen).toBe(false)
})

it('opens on the day in the address, and goes back to today', () => {
  const month = renderMonth('2026-12-31')
  expect(month.current).toMatchObject({ cursor: { year: 2026, month: 11 }, isDayOpen: true })
  act(() => month.current.move(1))
  expect(month.current.cursor).toEqual({ year: 2027, month: 0 })
  act(() => month.current.goToToday())
  expect(month.current).toMatchObject({
    cursor: { year: 2026, month: 7 },
    selected: new Date(2026, 7, 10),
  })
})
