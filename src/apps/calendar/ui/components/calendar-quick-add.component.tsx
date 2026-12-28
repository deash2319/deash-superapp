'use client'

import { useState, type FormEvent } from 'react'
import { sortBadges, type Badge } from '../../domain/calendar-badge.entity'
import { dateKey } from '../../domain/calendar-day.entity'
import {
  buildQuickTextRequest,
  resolveProposal,
  type CalendarIntent,
  type QuickTextError,
} from '../../domain/calendar-intent.entity'
import { dayHeading, shortDate, shortDay, timeLabel } from '../../domain/calendar-label.entity'
import {
  confirmTimeGuess,
  needsAi,
  parseQuickText,
  quickAddDraft,
  type QuickAdd,
  type QuickCancel,
} from '../../domain/calendar-quick-add.entity'
import type { DayPeriod } from '../../domain/calendar.constants'
import { useCalendarDelete } from '../hooks/use-calendar-delete.hook'
import { useCalendarStore } from '../hooks/use-calendar-store.hook'
import { interpretQuickTextAction } from '../../server/calendar.actions'
import { CalendarAmPmSheet } from './calendar-ampm-sheet.component'
import { CalendarIntentCard } from './calendar-intent-card.component'
import { Button } from '@/lib/ui/button'
import { toast } from '@/lib/ui/toast'
import { cn } from '@/lib/utils'

type Pending = QuickAdd & { timeGuess: NonNullable<QuickAdd['timeGuess']> }

const AI_ERRORS: Record<QuickTextError, string> = {
  'invalid-input': "I couldn't work that out. Try saying it another way.",
  unsure: "I couldn't work that out. Try saying it another way.",
  'signed-out': 'Sign in again to use smart add.',
  'not-configured': "Smart add isn't set up on this server yet.",
  busy: 'Too many tries just now. Wait a minute and try again.',
  failed: "Couldn't reach smart add. Try again.",
}

const isQuestion = (text: string) =>
  /\?\s*$/.test(text) ||
  /^\s*(what|when|where|which|who|how|any|anything|do|does|did|is|are|am|have|has)\b/i.test(text)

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
 * Sits just above the bottom bar, within reach of a thumb.
 */
export const CalendarQuickAdd = ({ className }: { className?: string }) => {
  const { data, dispatch, now } = useCalendarStore()
  const deleteEvents = useCalendarDelete()
  const badges = sortBadges(data.badges)
  const [selectedBadgeId, setSelectedBadgeId] = useState(
    () => badges.find((badge) => badge.memberId === data.userId)?.id ?? badges[0]?.id ?? '',
  )
  const [text, setText] = useState('')
  const [pending, setPending] = useState<Pending | null>(null)
  const [intent, setIntent] = useState<CalendarIntent | null>(null)
  const [isThinking, setIsThinking] = useState(false)

  const parsed = text.trim()
    ? parseQuickText(text, { now, selectedBadgeId, badges, events: data.events })
    : null
  const usesAi = parsed !== null && needsAi(text, parsed)
  const isCancel = parsed?.kind === 'cancel' && !usesAi
  const previewBadge =
    parsed?.kind === 'add' ? badges.find((badge) => badge.id === parsed.badgeId) : undefined

  const add = (line: QuickAdd) => {
    const draft = quickAddDraft(line)
    if (!draft) return
    dispatch({ type: 'addEvent', draft, now: new Date() })
    toast(`Added ${draft.title}`)
    setText('')
  }

  const ask = async () => {
    setIsThinking(true)
    const request = buildQuickTextRequest(text, {
      now,
      events: data.events,
      badges,
      selectedBadgeId,
    })
    const result = await interpretQuickTextAction(request)
    setIsThinking(false)
    if (!result.ok) {
      toast(AI_ERRORS[result.error])
      return
    }
    const resolved = resolveProposal(result.value, {
      events: data.events,
      badges,
      selectedBadgeId,
    })
    if (!resolved.ok) {
      toast(AI_ERRORS.unsure)
      return
    }
    setIntent(resolved.value)
  }

  const apply = (chosen: CalendarIntent) => {
    switch (chosen.kind) {
      case 'add':
        dispatch({ type: 'addEvent', draft: chosen.draft, now: new Date() })
        toast(`Added ${chosen.draft.title}`)
        break
      case 'edit': {
        const { event } = chosen
        dispatch({ type: 'saveEvent', id: event.id, draft: chosen.draft })
        toast(`Changed ${chosen.draft.title}`, {
          action: {
            label: 'Undo',
            onClick: () => dispatch({ type: 'saveEvent', id: event.id, draft: event }),
          },
        })
        break
      }
      case 'delete':
        deleteEvents([chosen.event.id])
        break
      case 'delete-one': {
        const { event, day } = chosen
        dispatch({ type: 'skipDay', id: event.id, day })
        toast(`Removed ${event.title} on ${shortDate(day)}`, {
          action: {
            label: 'Undo',
            onClick: () => dispatch({ type: 'unskipDay', id: event.id, day }),
          },
        })
        break
      }
      case 'find':
      case 'unclear':
        return
    }
    setText('')
  }

  const closeIntent = (confirmed: boolean) => {
    if (intent && confirmed) apply(intent)
    if (intent?.kind === 'find') setText('')
    setIntent(null)
  }

  const submit = (submitEvent: FormEvent) => {
    submitEvent.preventDefault()
    if (!parsed || isThinking) return
    if (usesAi) {
      void ask()
      return
    }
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

  const buttonLabel = isThinking
    ? 'Thinking…'
    : usesAi
      ? isQuestion(text)
        ? 'Ask'
        : 'Next'
      : isCancel
        ? 'Remove'
        : 'Add'

  return (
    <div className={cn('px-5 pt-3 pb-3', className)}>
      {intent && (
        <CalendarIntentCard
          intent={intent}
          badges={badges}
          now={now}
          onConfirm={() => closeIntent(true)}
          onCancel={() => closeIntent(false)}
        />
      )}
      {parsed && !intent && (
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
            {usesAi
              ? "I'll work this out and check with you before anything changes"
              : parsed.kind === 'cancel'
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
          aria-busy={isThinking}
          disabled={!parsed || isThinking || (!usesAi && parsed.kind === 'add' && !parsed.startsAt)}
        >
          {buttonLabel}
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
