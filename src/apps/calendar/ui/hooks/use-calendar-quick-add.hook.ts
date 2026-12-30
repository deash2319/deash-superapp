import { useState, type FormEvent } from 'react'
import { ownBadgeId, sortBadges, type Badge } from '../../domain/calendar-badge.entity'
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
import { interpretQuickTextAction } from '../../server/calendar.actions'
import { toast } from '@/lib/ui/toast'
import { useCalendarDeleteOne } from './use-calendar-delete-one.hook'
import { useCalendarDelete } from './use-calendar-delete.hook'
import { useCalendarEdit } from './use-calendar-edit.hook'
import { useCalendarFilter } from './use-calendar-filter.hook'
import { useCalendarStore } from './use-calendar-store.hook'

/** A line read by the rules, whose hour was typed without am or pm. */
export type PendingQuickAdd = QuickAdd & { timeGuess: NonNullable<QuickAdd['timeGuess']> }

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
    if (only.recurrence) return `Will remove every repeat of ${only.title} (${only.recurrence})`
    return `Will remove: ${only.title} · ${dayHeading(only.startsAt, now)}`
  }
  return `Will remove ${cancel.matches.length} events`
}

/**
 * What is typed in the quick add and what comes of it: the preview, the am/pm question, and the
 * AI's card. The phone's bar and the laptop's box both draw it.
 */
export const useCalendarQuickAdd = () => {
  const { data, dispatch, now } = useCalendarStore()
  const deleteEvents = useCalendarDelete()
  const deleteOne = useCalendarDeleteOne()
  const { edit } = useCalendarEdit()
  const { show } = useCalendarFilter()
  const badges = sortBadges(data.badges)
  const [selectedBadgeId, setSelectedBadgeId] = useState(() => ownBadgeId(badges, data.userId))
  const [text, setText] = useState('')
  const [pending, setPending] = useState<PendingQuickAdd | null>(null)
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
    show(draft.badgeId)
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
        show(chosen.draft.badgeId)
        toast(`Added ${chosen.draft.title}`)
        break
      case 'edit':
        edit(chosen.event, chosen.draft, `Changed ${chosen.draft.title}`)
        show(chosen.draft.badgeId)
        break
      case 'delete':
        deleteEvents([chosen.event.id])
        break
      case 'delete-one':
        deleteOne(chosen.event, chosen.day)
        break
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

  /** What the line will do, in words. */
  const describe = (line: NonNullable<typeof parsed>) => {
    if (usesAi) return "I'll work this out and check with you before anything changes"
    return line.kind === 'cancel' ? describeCancel(line, now) : describeAdd(line, previewBadge, now)
  }

  return {
    badges,
    now,
    text,
    setText,
    selectedBadgeId,
    setSelectedBadgeId,
    submit,
    buttonLabel,
    isCancel,
    isThinking,
    /** False while there is nothing to send yet, or an answer is on its way. */
    canSubmit:
      parsed !== null &&
      !isThinking &&
      (usesAi || parsed.kind !== 'add' || Boolean(parsed.startsAt)),
    /** Null while nothing is typed, or while the AI's card is up in its place. */
    preview:
      parsed && !intent
        ? {
            text: describe(parsed),
            colour: previewBadge?.colour,
            // An hour typed without am or pm is only a guess; the question after Add checks it.
            draft:
              parsed.kind === 'add' && !usesAi && !parsed.timeGuess ? quickAddDraft(parsed) : null,
          }
        : null,
    intent,
    closeIntent,
    pending,
    confirm,
    cancelPending: () => setPending(null),
  }
}

export type CalendarQuickAddState = ReturnType<typeof useCalendarQuickAdd>
