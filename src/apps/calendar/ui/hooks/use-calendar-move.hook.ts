import { useEffect, useRef, useState } from 'react'
import type { ListedEvent } from '../../domain/calendar-day-events.entity'
import { dateKey, startOfDay } from '../../domain/calendar-day.entity'
import { draftOf, type EventDraft } from '../../domain/calendar-event.entity'
import { timeLabel } from '../../domain/calendar-label.entity'
import {
  isSameTime,
  movedSeries,
  moveLabel,
  occurrenceDraft,
  withMove,
} from '../../domain/calendar-move.entity'
import { toastWithUndo } from '@/lib/ui/undo-toast'
import { useCalendarEdit } from './use-calendar-edit.hook'
import { useShownCalendar } from './use-calendar-filter.hook'
import { useCalendarStore } from './use-calendar-store.hook'

/** An event on its way: which one, on which of its days, and what it would become. */
export type Move = { listed: Pick<ListedEvent, 'event' | 'day'>; draft: EventDraft }

type MoveOptions = {
  /** After a drop: the day the event is on now, for the view to follow it there. */
  onMoved?: (day: Date) => void
}

/** "Moved dinner to Fri, Jan 1, 7:30pm", or "Changed dinner to 7pm–9pm" when only its end did. */
const messageFor = ({ listed, draft }: Move, isEvery: boolean) => {
  const before = occurrenceDraft(listed)
  const every = isEvery ? 'every ' : ''
  const isLonger = isSameTime({ ...before, endsAt: null }, { ...draft, endsAt: null })
  if (isLonger) return `Changed ${every}${draft.title} to ${timeLabel(draft)}`
  return isEvery
    ? `Moved every ${draft.title}. This one is now ${moveLabel(draft)}`
    : `Moved ${draft.title} to ${moveLabel(draft)}`
}

/**
 * Moving an event by hand, however it is held: `propose` shows where it would go, `drop` keeps it
 * there, `cancel` puts it back. A repeat asks which ones first. Every move can be undone, and none
 * writes over what the other person changed meanwhile.
 */
export const useCalendarMove = ({ onMoved }: MoveOptions = {}) => {
  const { data, dispatch } = useCalendarStore()
  const shown = useShownCalendar()
  const { edit } = useCalendarEdit()
  const [move, setMove] = useState<Move | null>(null)
  const [isAsking, setIsAsking] = useState(false)
  // A drop comes from the same press as the last step, before the screen has drawn it.
  const latest = useRef<Move | null>(null)
  // The event is drawn afresh wherever it lands, so the keyboard has to find it again.
  const [landed, setLanded] = useState<{ id: string; day: Date } | null>(null)

  useEffect(() => {
    if (!landed) return
    // A sheet that just closed gives the focus back first.
    const timer = setTimeout(() => {
      const key = `${landed.id} ${dateKey(landed.day)}`
      document.querySelector<HTMLElement>(`[data-event="${key}"]`)?.focus({ preventScroll: true })
    })
    return () => clearTimeout(timer)
  }, [landed])

  const propose = (next: Move | null) => {
    latest.current = next
    setMove(next)
  }

  const stop = () => {
    propose(null)
    setIsAsking(false)
  }

  const cancel = () => {
    const { current } = latest
    stop()
    if (current) setLanded({ id: current.listed.event.id, day: current.listed.day })
  }

  const keep = (which: 'one' | 'every') => {
    const { current } = latest
    stop()
    if (!current) return
    const { listed, draft } = current
    const { event, day } = listed
    const series = data.events.find((item) => item.id === event.id)
    const message = messageFor(current, which === 'every')
    const to = startOfDay(draft.startsAt)
    onMoved?.(to)
    setLanded({ id: event.id, day: to })
    if (!event.recurrence || !series) {
      edit(event, draft, message)
      return
    }
    const { id } = event
    const was = draftOf(series)
    if (which === 'one') {
      const copyId = crypto.randomUUID()
      setLanded({ id: copyId, day: to })
      dispatch({ type: 'moveOccurrence', id, day, copyId, draft, was, now: new Date() })
      toastWithUndo(message, () =>
        dispatch({ type: 'putBackOccurrence', id, day, copyId, was: draft }),
      )
      return
    }
    const { skippedDates: wasSkipped } = series
    const moved = movedSeries(series, day, draft)
    dispatch({ type: 'moveSeries', id, ...moved, was, wasSkipped })
    toastWithUndo(message, () =>
      dispatch({
        type: 'moveSeries',
        id,
        draft: was,
        skippedDates: wasSkipped,
        was: moved.draft,
        wasSkipped: moved.skippedDates,
      }),
    )
  }

  const drop = () => {
    const { current } = latest
    if (!current || isSameTime(occurrenceDraft(current.listed), current.draft)) cancel()
    else if (current.listed.event.recurrence) setIsAsking(true)
    else keep('one')
  }

  return {
    move,
    /** True while "Just this one or every one?" waits for an answer. */
    isAsking,
    /** The calendar with the event where it would go. */
    events: move ? withMove(shown.events, move.listed, move.draft) : shown.events,
    propose,
    drop,
    cancel,
    keep,
  }
}

export type CalendarMoveState = ReturnType<typeof useCalendarMove>
