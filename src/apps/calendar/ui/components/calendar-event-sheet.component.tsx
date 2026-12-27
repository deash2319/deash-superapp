'use client'

import { useState, type ReactNode } from 'react'
import { sortBadges } from '../../domain/calendar-badge.entity'
import { addDays, dateKey, daysBetween, fromDateKey } from '../../domain/calendar-day.entity'
import {
  eventDraftSchema,
  occurrenceOn,
  type CalendarEvent,
} from '../../domain/calendar-event.entity'
import {
  dayHeading,
  recurrenceLabel,
  shortDate,
  timeLabel,
} from '../../domain/calendar-label.entity'
import {
  DAY_PERIODS,
  RECURRENCES,
  type DayPeriod,
  type Recurrence,
} from '../../domain/calendar.constants'
import { useCalendarDelete } from '../hooks/use-calendar-delete.hook'
import { useCalendarStore } from '../hooks/use-calendar-store.hook'
import { Button } from '@/lib/ui/button'
import { Input } from '@/lib/ui/input'
import { Sheet } from '@/lib/ui/sheet'
import { toast } from '@/lib/ui/toast'
import { cn } from '@/lib/utils'

type WhenMode = 'timed' | 'period' | 'allday'

type EventForm = {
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
const endsNextDay = ({ startTime, endTime }: Pick<EventForm, 'startTime' | 'endTime'>) =>
  endTime !== '' && startTime !== '' && endTime < startTime

/** The form starts from the stored event, so editing a repeat changes the whole series. */
const formFromEvent = (event: CalendarEvent): EventForm => {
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

const draftFromForm = (form: EventForm) => {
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

const fieldLabel = 'mb-1.5 block text-xs tracking-wide text-muted-foreground uppercase'
const selectClass =
  'h-12 w-full rounded-md border border-input bg-background px-3 text-base outline-none focus-visible:ring-3 focus-visible:ring-ring/50'

const Field = ({
  label,
  htmlFor,
  children,
}: {
  label: string
  htmlFor?: string
  children: ReactNode
}) => (
  <div>
    {htmlFor ? (
      <label htmlFor={htmlFor} className={fieldLabel}>
        {label}
      </label>
    ) : (
      <span className={fieldLabel}>{label}</span>
    )}
    {children}
  </div>
)

const Detail = ({ label, children }: { label: string; children: ReactNode }) => (
  <div>
    <dt className={fieldLabel}>{label}</dt>
    <dd className="break-words">{children}</dd>
  </div>
)

type CalendarEventSheetProps = {
  /** The event as it falls on the day that was tapped; null keeps the sheet closed. */
  occurrence: CalendarEvent | null
  onClose: () => void
}

/** Shows an event, edits it, or deletes it (one repeat or the whole series). */
export const CalendarEventSheet = ({ occurrence, onClose }: CalendarEventSheetProps) => {
  const { data, dispatch, now } = useCalendarStore()
  const deleteEvents = useCalendarDelete()
  const stored = occurrence ? data.events.find((item) => item.id === occurrence.id) : undefined
  const [form, setForm] = useState<EventForm | null>(null)
  const [error, setError] = useState<string | null>(null)

  const close = () => {
    setForm(null)
    setError(null)
    onClose()
  }
  if (!occurrence || !stored) return null
  // The saved event, on the day that was tapped, so an edit shows here at once.
  const shown = occurrenceOn(stored, occurrence.startsAt)

  const badges = sortBadges(data.badges)
  const badge = badges.find((item) => item.id === stored.badgeId)
  const set = <K extends keyof EventForm>(key: K, value: EventForm[K]) =>
    setForm((previous) => (previous ? { ...previous, [key]: value } : previous))

  const save = () => {
    if (!form) return
    const parsed = draftFromForm(form)
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Check the details and try again.')
      return
    }
    dispatch({ type: 'saveEvent', id: stored.id, draft: parsed.data })
    toast(`Saved ${parsed.data.title}`)
    setForm(null)
    setError(null)
  }

  const deleteThisOne = () => {
    dispatch({ type: 'skipDay', id: stored.id, day: occurrence.startsAt })
    toast(`Removed ${stored.title} on ${shortDate(occurrence.startsAt)}`)
    close()
  }

  const deleteAll = () => {
    deleteEvents([stored.id])
    close()
  }

  return (
    <Sheet
      open
      onOpenChange={(open) => !open && close()}
      title={form ? 'Edit event' : stored.title}
    >
      {form ? (
        <form
          noValidate
          className="flex flex-col gap-4"
          onSubmit={(submitEvent) => {
            submitEvent.preventDefault()
            save()
          }}
        >
          <Field label="Title" htmlFor="calendar-title">
            <Input
              id="calendar-title"
              value={form.title}
              onChange={(change) => set('title', change.target.value)}
            />
          </Field>
          <Field label="Who" htmlFor="calendar-who">
            <select
              id="calendar-who"
              className={selectClass}
              value={form.badgeId}
              onChange={(change) => set('badgeId', change.target.value)}
            >
              {badges.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="When">
            <div role="radiogroup" aria-label="When" className="mb-2 flex gap-1.5">
              {(
                [
                  ['timed', 'Time'],
                  ['period', 'am / pm'],
                  ['allday', 'All day'],
                ] as const
              ).map(([mode, label]) => (
                <button
                  key={mode}
                  type="button"
                  role="radio"
                  aria-checked={form.when === mode}
                  onClick={() => set('when', mode)}
                  className={cn(
                    'h-11 flex-1 rounded-md border text-sm font-medium',
                    form.when === mode
                      ? 'border-transparent bg-primary text-primary-foreground'
                      : 'bg-card text-muted-foreground',
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
            {form.when === 'allday' && (
              <div className="flex gap-2">
                <Input
                  type="date"
                  aria-label="First day"
                  value={form.startDate}
                  onChange={(change) => set('startDate', change.target.value)}
                />
                <Input
                  type="date"
                  aria-label="Last day"
                  value={form.endDate}
                  onChange={(change) => set('endDate', change.target.value)}
                />
              </div>
            )}
            {form.when === 'period' && (
              <div className="flex gap-2">
                <Input
                  type="date"
                  aria-label="Day"
                  value={form.startDate}
                  onChange={(change) => set('startDate', change.target.value)}
                />
                <select
                  aria-label="Morning or afternoon"
                  className={selectClass}
                  value={form.period}
                  onChange={(change) => set('period', change.target.value as DayPeriod)}
                >
                  {DAY_PERIODS.map((period) => (
                    <option key={period} value={period}>
                      {period}
                    </option>
                  ))}
                </select>
              </div>
            )}
            {form.when === 'timed' && (
              <div className="flex flex-col gap-2">
                <div className="flex gap-2">
                  <Input
                    type="date"
                    aria-label="Day"
                    value={form.startDate}
                    onChange={(change) => set('startDate', change.target.value)}
                  />
                  <Input
                    type="time"
                    aria-label="Starts at"
                    value={form.startTime}
                    onChange={(change) => set('startTime', change.target.value)}
                  />
                </div>
                <label className="flex min-h-11 items-center gap-2 text-sm text-muted-foreground">
                  <input
                    type="checkbox"
                    className="size-4"
                    checked={form.hasEndTime}
                    onChange={(change) => set('hasEndTime', change.target.checked)}
                  />
                  Ends at a set time
                </label>
                {form.hasEndTime && (
                  <Input
                    type="time"
                    aria-label="Ends at"
                    value={form.endTime}
                    onChange={(change) => set('endTime', change.target.value)}
                  />
                )}
                {form.hasEndTime && endsNextDay(form) && (
                  <p className="type-caption">Ends the next day.</p>
                )}
              </div>
            )}
          </Field>
          <Field label="Repeats" htmlFor="calendar-repeats">
            <select
              id="calendar-repeats"
              className={selectClass}
              value={form.recurrence}
              onChange={(change) => set('recurrence', change.target.value as Recurrence | '')}
            >
              <option value="">Doesn&apos;t repeat</option>
              {RECURRENCES.map((recurrence) => (
                <option key={recurrence} value={recurrence}>
                  {recurrence}
                </option>
              ))}
            </select>
          </Field>
          {form.recurrence && (
            <Field label="Ends on" htmlFor="calendar-until">
              <Input
                id="calendar-until"
                type="date"
                value={form.until}
                onChange={(change) => set('until', change.target.value)}
              />
              <p className="mt-1 type-caption">Leave blank to repeat forever.</p>
            </Field>
          )}
          {stored.recurrence && (
            <p className="type-caption">Changes here apply to every repeat of this event.</p>
          )}
          <Field label="Location" htmlFor="calendar-location">
            <Input
              id="calendar-location"
              value={form.location}
              onChange={(change) => set('location', change.target.value)}
            />
          </Field>
          <Field label="Notes" htmlFor="calendar-notes">
            <textarea
              id="calendar-notes"
              rows={3}
              className="w-full resize-none rounded-md border border-input bg-background px-3 py-2 text-base outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
              value={form.notes}
              onChange={(change) => set('notes', change.target.value)}
            />
          </Field>
          <Field label="Link" htmlFor="calendar-link">
            <Input
              id="calendar-link"
              type="url"
              inputMode="url"
              placeholder="https://"
              value={form.link}
              onChange={(change) => set('link', change.target.value)}
            />
          </Field>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <div className="flex gap-2">
            <Button
              type="button"
              variant="secondary"
              className="flex-1"
              onClick={() => {
                setForm(null)
                setError(null)
              }}
            >
              Cancel
            </Button>
            <Button type="submit" className="flex-1">
              Save
            </Button>
          </div>
        </form>
      ) : (
        <>
          <dl className="flex flex-col gap-4">
            <Detail label="Who">
              <span className="inline-flex items-center gap-2">
                <span
                  aria-hidden
                  className="size-2.5 rounded-full bg-muted-foreground"
                  style={badge ? { background: badge.colour } : undefined}
                />
                {badge?.name ?? 'Nobody'}
              </span>
            </Detail>
            <Detail label="When">
              {stored.isAllDay &&
              stored.endsAt &&
              dateKey(stored.endsAt) !== dateKey(stored.startsAt)
                ? `${shortDate(stored.startsAt)} – ${shortDate(stored.endsAt)}, all day`
                : `${dayHeading(shown.startsAt, now)}, ${timeLabel(shown)}`}
            </Detail>
            {stored.recurrence && <Detail label="Repeats">{recurrenceLabel(stored)}</Detail>}
            {stored.location && <Detail label="Location">{stored.location}</Detail>}
            {stored.notes && <Detail label="Notes">{stored.notes}</Detail>}
            {stored.link && (
              <Detail label="Link">
                <a
                  href={stored.link}
                  target="_blank"
                  rel="noreferrer"
                  className="underline underline-offset-2"
                >
                  {stored.link}
                </a>
              </Detail>
            )}
          </dl>
          <div className="flex flex-col gap-2 border-t pt-4">
            <Button size="block" onClick={() => setForm(formFromEvent(stored))}>
              Edit
            </Button>
            {stored.recurrence ? (
              <div className="flex gap-2">
                <Button variant="ghost" className="flex-1 text-destructive" onClick={deleteThisOne}>
                  Delete this one
                </Button>
                <Button variant="ghost" className="flex-1 text-destructive" onClick={deleteAll}>
                  Delete whole series
                </Button>
              </div>
            ) : (
              <Button variant="ghost" className="text-destructive" onClick={deleteAll}>
                Delete
              </Button>
            )}
          </div>
        </>
      )}
    </Sheet>
  )
}
