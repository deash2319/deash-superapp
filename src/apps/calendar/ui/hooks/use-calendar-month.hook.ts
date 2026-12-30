import { useState } from 'react'
import { dayFromAddress, shiftMonth, startOfDay } from '../../domain/calendar-day.entity'
import { eventsOnDay } from '../../domain/calendar-day-events.entity'
import { useCalendarPanel } from './use-calendar-panel.hook'
import { useShownCalendar } from './use-calendar-filter.hook'
import { useCalendarStore } from './use-calendar-store.hook'

const monthOf = (day: Date) => ({ year: day.getFullYear(), month: day.getMonth() })

/** Month's state and actions, for the phone and the laptop to draw. */
export const useCalendarMonth = (address: string | undefined) => {
  const { now } = useCalendarStore()
  const data = useShownCalendar()
  const panel = useCalendarPanel()
  const asked = dayFromAddress(address)
  const [selected, setSelected] = useState(() => asked ?? startOfDay(now))
  const [cursor, setCursor] = useState(() => monthOf(selected))
  // Where a laptop has no room for the day beside the month, it lies over it once it is asked for.
  const [isDayOpen, setIsDayOpen] = useState(asked !== null)

  return {
    data,
    now,
    panel,
    cursor,
    move: (by: -1 | 1) => setCursor((current) => shiftMonth(current, by)),
    selected,
    /** What the picked day has on. */
    events: eventsOnDay(data.events, selected),
    select: (day: Date) => {
      setSelected(startOfDay(day))
      setIsDayOpen(true)
    },
    goToToday: () => {
      setSelected(startOfDay(now))
      setCursor(monthOf(now))
    },
    isDayOpen,
    closeDay: () => setIsDayOpen(false),
  }
}

export type CalendarMonthState = ReturnType<typeof useCalendarMonth>
