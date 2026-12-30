import { useState } from 'react'
import { dayFromAddress, isSameDay, shiftMonth, startOfDay } from '../../domain/calendar-day.entity'
import { eventsOnDay } from '../../domain/calendar-day-events.entity'
import { monthWeeks } from '../../domain/calendar-month-layout.entity'
import { useCalendarPanel } from './use-calendar-panel.hook'
import { useCalendarFreeEvenings } from './use-calendar-free-evenings.hook'
import { useCalendarMove } from './use-calendar-move.hook'
import { useCalendarStore } from './use-calendar-store.hook'

const monthOf = (day: Date) => ({ year: day.getFullYear(), month: day.getMonth() })

/** Month's state and actions, for the phone and the laptop to draw. */
export const useCalendarMonth = (address: string | undefined) => {
  const { data: calendar, now } = useCalendarStore()
  const panel = useCalendarPanel()
  const isFree = useCalendarFreeEvenings()
  const asked = dayFromAddress(address)
  const [selected, setSelected] = useState(() => asked ?? startOfDay(now))
  const [cursor, setCursor] = useState(() => monthOf(selected))
  // Where a laptop has no room for the day beside the month, it lies over it once it is asked for.
  const [isDayOpen, setIsDayOpen] = useState(asked !== null)

  const moving = useCalendarMove({
    // The keyboard can take an event out of the month on the screen, which then goes along.
    onMoved: (day) => {
      if (
        !monthWeeks(cursor.year, cursor.month)
          .flat()
          .some((shown) => isSameDay(shown, day))
      )
        setCursor(monthOf(day))
    },
  })
  const data = { ...calendar, events: moving.events }

  return {
    data,
    now,
    panel,
    /** Whether a day's evening is to be marked as free for both. */
    isFree,
    moving,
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
