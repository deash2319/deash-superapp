import { useSearchParams } from 'next/navigation'
import { useState } from 'react'
import {
  addDays,
  dateKey,
  dayFromAddress,
  isSameDay,
  startOfDay,
} from '../../domain/calendar-day.entity'
import { draftFromForm } from '../../domain/calendar-event-form.entity'
import type { CalendarEvent } from '../../domain/calendar-event.entity'
import { weekOf } from '../../domain/calendar-week-layout.entity'
import { useCalendarPanel } from './use-calendar-panel.hook'
import { useCalendarFreeEvenings } from './use-calendar-free-evenings.hook'
import { useCalendarMove } from './use-calendar-move.hook'
import { useCalendarStore } from './use-calendar-store.hook'

const DAYS = 7

/** The week goes in the address, which `useSearchParams` follows without asking the server. */
const showWeekOf = (day: Date, today: Date) =>
  window.history.pushState(
    null,
    '',
    isSameDay(day, today)
      ? window.location.pathname
      : `${window.location.pathname}?week=${dateKey(day)}`,
  )

/** Week's state and actions, for the phone and the laptop to draw. */
export const useCalendarWeek = () => {
  const { data: calendar, now } = useCalendarStore()
  const panel = useCalendarPanel()
  const isFree = useCalendarFreeEvenings()
  const [openedDay, setOpenedDay] = useState<Date | null>(null)
  const today = startOfDay(now)
  const from = dayFromAddress(useSearchParams().get('week') ?? undefined) ?? today

  const week = weekOf(from)

  const goTo = (day: Date) => {
    setOpenedDay(null)
    showWeekOf(day, today)
  }

  const moving = useCalendarMove({
    // The keyboard can take an event out of the week on the screen, which then goes along.
    onMoved: (day) => {
      if (!week.some((shown) => isSameDay(shown, day))) goTo(day)
    },
  })
  const data = { ...calendar, events: moving.events }

  const { event, form, isAdding } = panel.editor
  const typed = isAdding && form ? draftFromForm(form) : null

  return {
    data,
    now,
    panel,
    /** Whether a day's evening is to be marked as free for both. */
    isFree,
    /** The phone's seven days: from today, or from the day in the address. */
    days: Array.from({ length: DAYS }, (_, index) => addDays(from, index)),
    /** The laptop's week, Monday first, that holds the same day. */
    week,
    moving,
    isFromToday: isSameDay(from, today),
    move: (by: -1 | 1) => goTo(addDays(from, by * DAYS)),
    goToToday: () => goTo(today),
    /** A day opened beside the week, from its heading or its "+2". */
    openedDay,
    openDay: (day: Date) => setOpenedDay(startOfDay(day)),
    closeDay: () => setOpenedDay(null),
    /** The new event as typed so far, to show where it goes. */
    draft:
      event && typed?.success
        ? ({
            ...event,
            ...typed.data,
            title: form?.title.trim() || 'New event',
          } satisfies CalendarEvent)
        : null,
  }
}

export type CalendarWeekState = ReturnType<typeof useCalendarWeek>
