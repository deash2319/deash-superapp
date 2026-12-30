import { isSameDay, startOfDay } from './calendar-day.entity'
import { formFromEvent, type EventForm } from './calendar-event-form.entity'
import type { CalendarEvent } from './calendar-event.entity'
import { atMinute, minuteOf, type Slot } from './calendar-week-layout.entity'
import { DEFAULT_START_HOUR } from './calendar.constants'

// Adding with the event form: it opens on an event that isn't there yet, so the form, the panel
// and the questions around them are the same as for an edit. Nothing is stored until Save.

const NEW_EVENT_ID = 'new'

const LENGTH = 60
const HALF_HOUR = 30
const DAY_MINUTES = 24 * 60

/** The event the form opens on, with only its time and who it is for. */
export const blankEvent = ({ startsAt, endsAt }: Slot, badgeId: string): CalendarEvent => ({
  id: NEW_EVENT_ID,
  title: '',
  badgeId,
  isAllDay: false,
  dayPeriod: null,
  startsAt,
  endsAt,
  recurrence: null,
  recursUntil: null,
  skippedDates: [],
  location: null,
  notes: null,
  link: null,
  createdBy: null,
  createdAt: startsAt,
})

export const isNewEvent = (event: Pick<CalendarEvent, 'id'>) => event.id === NEW_EVENT_ID

/** The time to start from when only a day was picked: 9am for an hour, or later today. */
export const slotOn = (date: Date, now: Date): Slot => {
  const day = startOfDay(date)
  const nine = DEFAULT_START_HOUR * 60
  const next = Math.ceil(minuteOf(now) / HALF_HOUR) * HALF_HOUR
  const from = isSameDay(day, now) ? Math.min(DAY_MINUTES - LENGTH, Math.max(nine, next)) : nine
  return { startsAt: atMinute(day, from), endsAt: atMinute(day, from + LENGTH) }
}

const minutesIn = (time: string) => {
  const [hours = 0, minutes = 0] = time.split(':').map(Number)
  return hours * 60 + minutes
}

const timeIn = (minutes: number) => {
  const inDay = ((minutes % DAY_MINUTES) + DAY_MINUTES) % DAY_MINUTES
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${pad(Math.floor(inDay / 60))}:${pad(inDay % 60)}`
}

/** A new event keeps its length when its start is moved: 7pm for an hour, then 9pm for an hour. */
export const withStart = (form: EventForm, startTime: string): EventForm => {
  if (!form.hasEndTime || !startTime || !form.startTime || !form.endTime)
    return { ...form, startTime }
  const length = minutesIn(form.endTime) - minutesIn(form.startTime)
  return { ...form, startTime, endTime: timeIn(minutesIn(startTime) + length) }
}

/** The same form on another day and time, as when another spot of the grid is pressed. */
export const withSlot = (form: EventForm, slot: Slot): EventForm => {
  const { when, startDate, endDate, startTime, hasEndTime, endTime, extraDays } = formFromEvent(
    blankEvent(slot, form.badgeId),
  )
  return { ...form, when, startDate, endDate, startTime, hasEndTime, endTime, extraDays }
}
