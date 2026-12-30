import { act, renderHook } from '@testing-library/react'
import type { ReactNode } from 'react'
import { expect, it } from 'vitest'
import { createCalendarMocks } from '../../server/calendar.container'
import { CalendarTestStore } from '../calendar-test-store.component'
import { useCalendarList } from './use-calendar-list.hook'

const now = new Date(2026, 7, 10, 12)

const renderList = () =>
  renderHook(useCalendarList, {
    wrapper: ({ children }: { children: ReactNode }) => (
      <CalendarTestStore data={createCalendarMocks(now)} now={now}>
        {children}
      </CalendarTestStore>
    ),
  }).result

it('repeats what lasts on each of its days for the phone, and lists it once for the laptop', () => {
  const { sections, months } = renderList().current
  const holiday = ({ event }: { event: { title: string } }) => event.title === 'beach holiday'
  expect(sections.filter(({ events }) => events.some(holiday))).toHaveLength(6)
  expect(months.flatMap(({ days }) => days).filter(({ rows }) => rows.some(holiday))).toHaveLength(
    1,
  )
})

it('jumps to the day picked or the next with something on, each pick anew', () => {
  const list = renderList()
  expect(list.current.target).toBeNull()
  act(() => list.current.jumpTo(new Date(2026, 7, 12)))
  expect(list.current.target).toEqual({ day: new Date(2026, 7, 12), count: 1 })
  expect(list.current.jumpNote).toBe('')
  act(() => list.current.jumpTo(new Date(2026, 7, 13)))
  expect(list.current.target).toEqual({ day: new Date(2026, 7, 14), count: 2 })
  expect(list.current.jumpNote).toBe('Nothing on Thu, Aug 13. Next is Fri, Aug 14.')
})
