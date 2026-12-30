'use client'

import { CalendarMonthDesktop } from '../components/calendar-month-desktop.component'
import { CalendarMonthPhone } from '../components/calendar-month-phone.component'
import { useCalendarIsWide } from '../hooks/use-calendar-is-wide.hook'
import { useCalendarMonth } from '../hooks/use-calendar-month.hook'

type MonthProps = {
  /** The day asked for in the address (`?day=`), as the hub's Next 14 days opens one. */
  day?: string
}

/** A month at a time. One hook holds the state, above the choice of layout (ADR-0021). */
export const CalendarMonthScreen = ({ day }: MonthProps) => {
  const month = useCalendarMonth(day)
  return useCalendarIsWide() ? (
    <CalendarMonthDesktop month={month} />
  ) : (
    <CalendarMonthPhone month={month} />
  )
}
