import { useEffect, useRef, type ReactNode } from 'react'
import type { Badge } from '../../domain/calendar-badge.entity'
import { draftFromForm, endsNextDay, type EventForm } from '../../domain/calendar-event-form.entity'
import type { CalendarEvent } from '../../domain/calendar-event.entity'
import {
  DAY_PERIODS,
  RECURRENCES,
  type DayPeriod,
  type Recurrence,
} from '../../domain/calendar.constants'
import { Input } from '@/lib/ui/input'
import { Select } from '@/lib/ui/select'
import { Textarea } from '@/lib/ui/textarea'
import { cn } from '@/lib/utils'
import { CalendarClashHint } from './calendar-clash-hint.component'

const fieldLabel = 'mb-1.5 block text-xs tracking-wide text-muted-foreground uppercase'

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

type CalendarEventFormProps = {
  form: EventForm
  badges: readonly Badge[]
  /** The event as it is stored, or the blank one a new event starts from. */
  event: CalendarEvent
  /** While this is set the title has the focus, and takes it again when it changes. */
  titleFocusKey?: object | null
  onChange: <K extends keyof EventForm>(field: K, value: EventForm[K]) => void
}

/** The details of an event as inputs. The sheet around it owns the buttons and the saving. */
export const CalendarEventForm = ({
  form,
  badges,
  event,
  titleFocusKey,
  onChange,
}: CalendarEventFormProps) => {
  const title = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (titleFocusKey) title.current?.focus()
  }, [titleFocusKey])

  return (
    <>
      <Field label="Title" htmlFor="calendar-title">
        <Input
          id="calendar-title"
          ref={title}
          value={form.title}
          onChange={(change) => onChange('title', change.target.value)}
        />
      </Field>
      <Field label="Who" htmlFor="calendar-who">
        <Select
          id="calendar-who"

          value={form.badgeId}
          onChange={(change) => onChange('badgeId', change.target.value)}
        >
          {badges.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </Select>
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
              onClick={() => onChange('when', mode)}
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
              onChange={(change) => onChange('startDate', change.target.value)}
            />
            <Input
              type="date"
              aria-label="Last day"
              value={form.endDate}
              onChange={(change) => onChange('endDate', change.target.value)}
            />
          </div>
        )}
        {form.when === 'period' && (
          <div className="flex gap-2">
            <Input
              type="date"
              aria-label="Day"
              value={form.startDate}
              onChange={(change) => onChange('startDate', change.target.value)}
            />
            <Select
              aria-label="Morning or afternoon"

              value={form.period}
              onChange={(change) => onChange('period', change.target.value as DayPeriod)}
            >
              {DAY_PERIODS.map((period) => (
                <option key={period} value={period}>
                  {period}
                </option>
              ))}
            </Select>
          </div>
        )}
        {form.when === 'timed' && (
          <div className="flex flex-col gap-2">
            <div className="flex gap-2">
              <Input
                type="date"
                aria-label="Day"
                value={form.startDate}
                onChange={(change) => onChange('startDate', change.target.value)}
              />
              <Input
                type="time"
                aria-label="Starts at"
                value={form.startTime}
                onChange={(change) => onChange('startTime', change.target.value)}
              />
            </div>
            <label className="flex min-h-11 items-center gap-2 text-sm text-muted-foreground">
              <input
                type="checkbox"
                className="size-4"
                checked={form.hasEndTime}
                onChange={(change) => onChange('hasEndTime', change.target.checked)}
              />
              Ends at a set time
            </label>
            {form.hasEndTime && (
              <Input
                type="time"
                aria-label="Ends at"
                value={form.endTime}
                onChange={(change) => onChange('endTime', change.target.value)}
              />
            )}
            {form.hasEndTime && endsNextDay(form) && (
              <p className="type-caption">Ends the next day.</p>
            )}
          </div>
        )}
        <CalendarClashHint
          draft={draftFromForm(form).data ?? null}
          editing={event}
          className="mt-2 text-sm"
        />
      </Field>
      <Field label="Repeats" htmlFor="calendar-repeats">
        <Select
          id="calendar-repeats"

          value={form.recurrence}
          onChange={(change) => onChange('recurrence', change.target.value as Recurrence | '')}
        >
          <option value="">Doesn&apos;t repeat</option>
          {RECURRENCES.map((recurrence) => (
            <option key={recurrence} value={recurrence}>
              {recurrence}
            </option>
          ))}
        </Select>
      </Field>
      {form.recurrence && (
        <Field label="Ends on" htmlFor="calendar-until">
          <Input
            id="calendar-until"
            type="date"
            value={form.until}
            onChange={(change) => onChange('until', change.target.value)}
          />
          <p className="mt-1 type-caption">Leave blank to repeat forever.</p>
        </Field>
      )}
      {event.recurrence && (
        <p className="type-caption">Changes here apply to every repeat of this event.</p>
      )}
      <Field label="Location" htmlFor="calendar-location">
        <Input
          id="calendar-location"
          value={form.location}
          onChange={(change) => onChange('location', change.target.value)}
        />
      </Field>
      <Field label="Notes" htmlFor="calendar-notes">
        <Textarea
          id="calendar-notes"
          rows={3}
          className="resize-none"
          value={form.notes}
          onChange={(change) => onChange('notes', change.target.value)}
        />
      </Field>
      <Field label="Link" htmlFor="calendar-link">
        <Input
          id="calendar-link"
          type="url"
          inputMode="url"
          placeholder="https://"
          value={form.link}
          onChange={(change) => onChange('link', change.target.value)}
        />
      </Field>
    </>
  )
}
