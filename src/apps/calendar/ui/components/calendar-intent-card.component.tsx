'use client'

import type { Badge } from '../../domain/calendar-badge.entity'
import { dateKey } from '../../domain/calendar-day.entity'
import type { EventDraft } from '../../domain/calendar-event.entity'
import type { CalendarIntent } from '../../domain/calendar-intent.entity'
import { shortDate, shortDay, timeLabel } from '../../domain/calendar-label.entity'
import { Button } from '@/lib/ui/button'
import { Card } from '@/lib/ui/card'
import { cn } from '@/lib/utils'
import { CalendarClashHint } from './calendar-clash-hint.component'

type Props = {
  intent: CalendarIntent
  badges: readonly Badge[]
  now: Date
  onConfirm: () => void
  onCancel: () => void
  className?: string
}

type Shown = Pick<
  EventDraft,
  'title' | 'badgeId' | 'isAllDay' | 'dayPeriod' | 'startsAt' | 'endsAt' | 'recurrence'
>

/** "dinner · Fri 7pm · us · repeats weekly", as the quick-add preview writes an event. */
export const describeEvent = (event: Shown, badges: readonly Badge[], now: Date) => {
  const who = badges.find((badge) => badge.id === event.badgeId)?.name
  const whoPart = who ? ` · ${who}` : ''
  const repeats = event.recurrence ? ` · repeats ${event.recurrence}` : ''
  if (event.isAllDay) {
    const days =
      event.endsAt && dateKey(event.endsAt) !== dateKey(event.startsAt)
        ? `${shortDate(event.startsAt)}–${shortDate(event.endsAt)}`
        : `${shortDate(event.startsAt)}, all day`
    return `${event.title} · ${days}${whoPart}${repeats}`
  }
  return `${event.title} · ${shortDay(event.startsAt, now)} ${shortDate(event.startsAt)} ${timeLabel(event)}${whoPart}${repeats}`
}

const isMove = (intent: Extract<CalendarIntent, { kind: 'edit' }>) =>
  intent.draft.startsAt.getTime() !== intent.event.startsAt.getTime() ||
  intent.draft.isAllDay !== intent.event.isAllDay ||
  intent.draft.dayPeriod !== intent.event.dayPeriod

const copyFor = (intent: CalendarIntent) => {
  switch (intent.kind) {
    case 'add':
      return { heading: 'Add this?', confirm: 'Add' }
    case 'edit':
      return isMove(intent)
        ? { heading: 'Move this?', confirm: 'Move' }
        : { heading: 'Change this?', confirm: 'Save' }
    case 'delete':
      return {
        heading: intent.event.recurrence ? 'Remove every repeat?' : 'Remove this?',
        confirm: 'Remove',
      }
    case 'delete-one':
      return { heading: 'Remove just this day?', confirm: 'Remove' }
    case 'find':
      return { heading: intent.message, confirm: null }
    case 'unclear':
      return { heading: intent.message, confirm: null }
  }
}

/**
 * What the AI made of a line, shown above the quick-add box. Nothing changes until the person
 * presses the button that names the change; answers and questions only need closing.
 */
export const CalendarIntentCard = ({
  intent,
  badges,
  now,
  onConfirm,
  onCancel,
  className,
}: Props) => {
  const { heading, confirm } = copyFor(intent)
  const isRemove = intent.kind === 'delete' || intent.kind === 'delete-one'

  const lines = (() => {
    switch (intent.kind) {
      case 'add':
        return [describeEvent(intent.draft, badges, now)]
      case 'edit':
        return [
          `From: ${describeEvent(intent.event, badges, now)}`,
          `To: ${describeEvent(intent.draft, badges, now)}`,
        ]
      case 'delete':
        return [describeEvent(intent.event, badges, now)]
      case 'delete-one':
        return [`${intent.event.title} · ${shortDay(intent.day, now)} ${shortDate(intent.day)}`]
      case 'find':
        return intent.events.map((event) => describeEvent(event, badges, now))
      case 'unclear':
        return []
    }
  })()

  return (
    <Card
      as="section"
      aria-label="Check before anything changes"
      className={cn('rounded-(--radius) border p-4 text-sm shadow-sm', className)}
    >
      <p className="font-medium">{heading}</p>
      {lines.length > 0 && (
        <ul className="mt-2 space-y-1 text-muted-foreground">
          {lines.map((line) => (
            <li key={line} className="truncate">
              {line}
            </li>
          ))}
        </ul>
      )}
      {(intent.kind === 'add' || intent.kind === 'edit') && (
        <CalendarClashHint
          draft={intent.draft}
          editing={intent.kind === 'edit' ? intent.event : undefined}
          className="mt-2"
        />
      )}
      <div className="mt-3 flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onCancel}>
          {confirm ? 'Cancel' : 'Close'}
        </Button>
        {confirm && (
          <Button type="button" variant={isRemove ? 'destructive' : 'primary'} onClick={onConfirm}>
            {confirm}
          </Button>
        )}
      </div>
    </Card>
  )
}
