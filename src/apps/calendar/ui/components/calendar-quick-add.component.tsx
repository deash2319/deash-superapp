'use client'

import { useState, type FormEvent } from 'react'
import { sortBadges, type Badge } from '../../domain/calendar-badge.entity'
import { dateKey } from '../../domain/calendar-day.entity'
import { dayHeading, shortDate, shortDay, timeLabel } from '../../domain/calendar-label.entity'
import {
  confirmTimeGuess,
  parseQuickText,
  quickAddDraft,
  type QuickAdd,
  type QuickCancel,
} from '../../domain/calendar-quick-add.entity'
import type { DayPeriod } from '../../domain/calendar.constants'
import { useCalendarDelete } from '../hooks/use-calendar-delete.hook'
import { useCalendarStore } from '../hooks/use-calendar-store.hook'
import { CalendarAmPmSheet } from './calendar-ampm-sheet.component'
import { Button } from '@/lib/ui/button'
import { toast } from '@/lib/ui/toast'
import { cn } from '@/lib/utils'

type Pending = QuickAdd & { timeGuess: NonNullable<QuickAdd['timeGuess']> }

const describeAdd = (add: QuickAdd, badge: Badge | undefined, now: Date) => {
  if (!add.startsAt) return "No time found yet. Add one, like 'thursday 7pm'."
  const who = badge ? ` · ${badge.name}` : ''
  if (add.isAllDay) {
    const days =
      add.endsAt && dateKey(add.endsAt) !== dateKey(add.startsAt)
        ? `${shortDate(add.startsAt)}–${shortDate(add.endsAt)}`
        : `${shortDate(add.startsAt)}, all day`
    return `${add.title} · ${days}${who}`
  }
  const repeats = add.recurrence ? ` · repeats ${add.recurrence}` : ''
  return `${add.title} · ${shortDay(add.startsAt, now)} ${timeLabel({ ...add, startsAt: add.startsAt })}${who}${repeats}`
}

const describeCancel = (cancel: QuickCancel, now: Date) => {
  const [only] = cancel.matches
  if (cancel.matches.length === 0) return 'Nothing matches that yet'
  if (cancel.matches.length === 1 && only) {
    return `Will remove: ${only.title} · ${dayHeading(only.startsAt, now)}`
  }
  return `Will remove ${cancel.matches.length} events`
}

/**
 * The one-line way to add ("dinner fri 7pm for us") or remove ("cancel dinner fri").
 * Sits at the bottom of the screen, within reach of a thumb.
 */
export const CalendarQuickAdd = () => {
  const { data, dispatch, now } = useCalendarStore()
  const deleteEvents = useCalendarDelete()
  const badges = sortBadges(data.badges)
  const [selectedBadgeId, setSelectedBadgeId] = useState(
    () => badges.find((badge) => badge.memberId === data.userId)?.id ?? badges[0]?.id ?? '',
  )
  const [text, setText] = useState('')
  const [pending, setPending] = useState<Pending | null>(null)

  const parsed = text.trim()
    ? parseQuickText(text, { now, selectedBadgeId, badges, events: data.events })
    : null
  const isCancel = parsed?.kind === 'cancel'
  const previewBadge =
    parsed?.kind === 'add' ? badges.find((badge) => badge.id === parsed.badgeId) : undefined

  const add = (line: QuickAdd) => {
    const draft = quickAddDraft(line)
    if (!draft) return
    dispatch({ type: 'addEvent', draft, now: new Date() })
    toast(`Added ${draft.title}`)
    setText('')
  }

  const submit = (submitEvent: FormEvent) => {
    submitEvent.preventDefault()
    if (!parsed) return
    if (parsed.kind === 'cancel') {
      deleteEvents(parsed.matches.map((match) => match.id))
      setText('')
      return
    }
    if (!parsed.startsAt) return
    if (parsed.timeGuess) {
      setPending({ ...parsed, timeGuess: parsed.timeGuess })
      return
    }
    add(parsed)
  }

  const confirm = (first: DayPeriod, second: DayPeriod | null) => {
    if (pending) add(confirmTimeGuess(pending, first, second))
    setPending(null)
  }

  return (
    <div className="fixed inset-x-0 bottom-0 z-10 mx-auto w-full max-w-lg border-t bg-background/95 px-5 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] backdrop-blur">
      {parsed && (
        <p
          aria-live="polite"
          className={cn(
            'mb-2 flex min-h-4 items-center gap-2 text-xs',
            isCancel ? 'text-destructive' : 'text-muted-foreground',
          )}
        >
          <span
            aria-hidden
            className={cn(
              'size-1.5 shrink-0 rounded-full',
              isCancel ? 'bg-destructive' : 'bg-muted-foreground',
            )}
            style={previewBadge ? { background: previewBadge.colour } : undefined}
          />
          <span className="truncate">
            {parsed.kind === 'cancel'
              ? describeCancel(parsed, now)
              : describeAdd(parsed, previewBadge, now)}
          </span>
        </p>
      )}
      <form onSubmit={submit} className="flex gap-2">
        <label htmlFor="calendar-quick-add" className="sr-only">
          Add or cancel an event
        </label>
        <input
          id="calendar-quick-add"
          value={text}
          onChange={(change) => setText(change.target.value)}
          placeholder="beach holiday, aug 10 to aug 15"
          autoComplete="off"
          enterKeyHint="done"
          className="h-12 min-w-0 flex-1 rounded-(--radius) border border-input bg-card px-4 text-base outline-none placeholder:text-muted-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
        />
        <Button
          type="submit"
          variant={isCancel ? 'destructive' : 'primary'}
          className="h-12"
          disabled={!parsed || (parsed.kind === 'add' && !parsed.startsAt)}
        >
          {isCancel ? 'Remove' : 'Add'}
        </Button>
      </form>
      <div role="radiogroup" aria-label="Add to" className="mt-2 flex gap-1.5">
        {badges.map((badge) => {
          const isSelected = badge.id === selectedBadgeId
          return (
            <button
              key={badge.id}
              type="button"
              role="radio"
              aria-checked={isSelected}
              onClick={() => setSelectedBadgeId(badge.id)}
              className={cn(
                'h-11 flex-1 truncate rounded-md border-[1.5px] bg-card px-2 text-xs font-medium',
                isSelected ? 'border-transparent' : 'text-muted-foreground',
              )}
              style={
                isSelected
                  ? { background: badge.colour, color: 'var(--calendar-on-badge)' }
                  : undefined
              }
            >
              add to {badge.name}
            </button>
          )
        })}
      </div>
      {pending && (
        <CalendarAmPmSheet
          pending={pending}
          colour={badges.find((badge) => badge.id === pending.badgeId)?.colour}
          onConfirm={confirm}
          onCancel={() => setPending(null)}
        />
      )}
    </div>
  )
}
