'use client'

import { CalendarWeekDesktop } from '../components/calendar-week-desktop.component'
import { CalendarWeekPhone } from '../components/calendar-week-phone.component'
import { useCalendarIsWide } from '../hooks/use-calendar-is-wide.hook'
import { useCalendarWeek } from '../hooks/use-calendar-week.hook'

/** Seven days: rows of chips on a phone, hours side by side on a laptop. */
export const CalendarWeekScreen = () => {
  const isWide = useCalendarIsWide()
  const week = useCalendarWeek()
  return isWide ? <CalendarWeekDesktop week={week} /> : <CalendarWeekPhone week={week} />
}
