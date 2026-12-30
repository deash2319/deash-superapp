'use client'

import { CalendarListDesktop } from '../components/calendar-list-desktop.component'
import { CalendarListPhone } from '../components/calendar-list-phone.component'
import { useCalendarIsWide } from '../hooks/use-calendar-is-wide.hook'
import { useCalendarList } from '../hooks/use-calendar-list.hook'

/** What is on from today. One hook holds the state, above the choice of layout (ADR-0021). */
export const CalendarListScreen = () => {
  const list = useCalendarList()
  return useCalendarIsWide() ? (
    <CalendarListDesktop list={list} />
  ) : (
    <CalendarListPhone list={list} />
  )
}
