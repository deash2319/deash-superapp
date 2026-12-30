import { addDays, dateKey, daysBetween, fromDateKey } from './calendar-day.entity'
import { eventDraftSchema, type CalendarEvent } from './calendar-event.entity'
import type { DayPeriod, Recurrence } from './calendar.constants'

// The event sheet's form: from an event to what the inputs show, and back to what gets saved.

type WhenMode = 'timed' | 'period' | 'allday'

/** What the event sheet's form holds: text and choices, as the inputs have them. */
export type EventForm = {
  title: string
  badgeId: string
  when: WhenMode
  startDate: string
  endDate: string
  startTime: string
  hasEndTime: boolean
  endTime: string
  /** Whole days a timed event runs before its end time; 0 but for the rare long one. */
  extraDays: number
  period: DayPeriod
  recurrence: Recurrence | ''
  until: string
  location: string
  notes: string
  link: string
}

const timeValue = (date: Date) =>
  `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`

/** "10pm to 1am": an end time earlier than the start is on the next day. */
export const endsNextDay = ({ startTime, endTime }: Pick<EventForm, 'startTime' | 'endTime'>) =>
  endTime !== '' && startTime !== '' && endTime < startTime

/** The form starts from the stored event, so editing a repeat changes the whole series. */
export const formFromEvent = (event: CalendarEvent): EventForm => {
  const when: WhenMode = event.isAllDay ? 'allday' : event.dayPeriod ? 'period' : 'timed'
  const startTime = when === 'timed' ? timeValue(event.startsAt) : '09:00'
  const endTime = when === 'timed' && event.endsAt ? timeValue(event.endsAt) : '10:00'
  const nights = when === 'timed' && event.endsAt ? daysBetween(event.startsAt, event.endsAt) : 0
  return {
    title: event.title,
    badgeId: event.badgeId,
    when,
    startDate: dateKey(event.startsAt),
    endDate: dateKey(event.endsAt ?? event.startsAt),
    startTime,
    hasEndTime: when === 'timed' && event.endsAt !== null,
    endTime,
    extraDays: Math.max(0, nights - (endsNextDay({ startTime, endTime }) ? 1 : 0)),
    period: event.dayPeriod ?? 'am',
    recurrence: event.recurrence ?? '',
    until: event.recursUntil ? dateKey(event.recursUntil) : '',
    location: event.location ?? '',
    notes: event.notes ?? '',
    link: event.link ?? '',
  }
}

const timedEnd = (form: EventForm, startDay: string) => {
  const end = fromDateKey(startDay, form.endTime || '10:00')
  return addDays(end, form.extraDays + (endsNextDay(form) ? 1 : 0))
}

/** What the form would save, or why it cannot. */
export const draftFromForm = (form: EventForm) => {
  const startDay = form.startDate || dateKey(new Date())
  const when =
    form.when === 'allday'
      ? {
          isAllDay: true,
          dayPeriod: null,
          startsAt: fromDateKey(startDay),
          endsAt: fromDateKey(form.endDate || startDay),
        }
      : form.when === 'period'
        ? { isAllDay: false, dayPeriod: form.period, startsAt: fromDateKey(startDay), endsAt: null }
        : {
            isAllDay: false,
            dayPeriod: null,
            startsAt: fromDateKey(startDay, form.startTime || '09:00'),
            endsAt: form.hasEndTime ? timedEnd(form, startDay) : null,
          }
  return eventDraftSchema.safeParse({
    title: form.title.trim() || 'untitled',
    badgeId: form.badgeId,
    ...when,
    recurrence: form.recurrence || null,
    recursUntil: form.recurrence && form.until ? fromDateKey(form.until) : null,
    location: form.location,
    notes: form.notes,
    link: form.link,
  })
}

/** True once the form holds something other than what it opened with. */
export const isFormChanged = (start: EventForm, form: EventForm) =>
  (Object.keys(start) as (keyof EventForm)[]).some((field) => start[field] !== form[field])
