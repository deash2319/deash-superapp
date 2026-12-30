import { act, renderHook } from '@testing-library/react'
import type { ReactNode } from 'react'
import { expect, it } from 'vitest'
import type { CalendarEvent } from '../../domain/calendar-event.entity'
import { createCalendarMocks } from '../../server/calendar.container'
import { CalendarTestStore } from '../calendar-test-store.component'
import { CalendarFilterProvider } from '../components/calendar-filter.component'
import { useCalendarFilter } from './use-calendar-filter.hook'
import { useCalendarFreeEvenings } from './use-calendar-free-evenings.hook'

const now = new Date(2026, 7, 10, 12)
const data = createCalendarMocks(now)
const [first] = data.events
if (!first) throw new Error('The sample calendar is empty')
const plain = { recurrence: null, recursUntil: null, isAllDay: false, dayPeriod: null }
const dinner: CalendarEvent = { ...first, ...plain, startsAt: new Date(2026, 7, 12, 19) }

const renderFree = (showsFreeEvenings: boolean) =>
  renderHook(() => ({ isFree: useCalendarFreeEvenings(), filter: useCalendarFilter() }), {
    wrapper: ({ children }: { children: ReactNode }) => (
      <CalendarTestStore
        data={{
          ...data,
          events: [dinner],
          viewSettings: { laptopLayout: 'wide', showsFreeEvenings },
        }}
        now={now}
      >
        <CalendarFilterProvider>{children}</CalendarFilterProvider>
      </CalendarTestStore>
    ),
  }).result

it('marks an evening from today on, and only for who asked', () => {
  expect(renderFree(false).current.isFree(new Date(2026, 7, 11))).toBe(false)
  const free = renderFree(true)
  expect(free.current.isFree(new Date(2026, 7, 9))).toBe(false)
  expect(free.current.isFree(new Date(2026, 7, 10))).toBe(true)
  expect(free.current.isFree(new Date(2026, 7, 12))).toBe(false)
})

it('goes by every event, one of a hidden badge too', () => {
  const free = renderFree(true)
  act(() => free.current.filter.toggle(dinner.badgeId))
  expect(free.current.filter.hiddenIds).toContain(dinner.badgeId)
  expect(free.current.isFree(new Date(2026, 7, 12))).toBe(false)
})
