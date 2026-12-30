import type { PointerEvent, RefObject } from 'react'
import { daysBetween, fromDateKey } from '../../domain/calendar-day.entity'
import { isSeveralDays } from '../../domain/calendar-event.entity'
import {
  atTimeOf,
  endingAt,
  MOVE_STEP_MINUTES,
  occurrenceDraft,
  shiftedBy,
} from '../../domain/calendar-move.entity'
import { useCalendarDrag, type Point } from './use-calendar-drag.hook'
import type { CalendarMoveState, Move } from './use-calendar-move.hook'

/** Where a point is: in a day's hours, or in the row for what has no hour. */
type Place = { day: Date; minute: number | null }

type Grab = { listed: Move['listed']; from: Place; isEnd: boolean }

type WeekDragOptions = Pick<CalendarMoveState, 'propose' | 'drop' | 'cancel'> & {
  /** The box the hours scroll in, and the row above them. */
  hours: RefObject<HTMLElement | null>
  anyTime: RefObject<HTMLElement | null>
  hourPx: number
}

const isIn = ({ left, right, top, bottom }: DOMRect, { x, y }: Point) =>
  x >= left && x < right && y >= top && y < bottom

/**
 * Dragging in the laptop's Week: to another time or day, by the bottom edge to another end, along
 * the row of what has no hour, or from there down into the hours. Never up into that row: an event
 * with a time keeps one.
 */
export const useCalendarWeekDrag = ({
  hours,
  anyTime,
  hourPx,
  propose,
  drop,
  cancel,
}: WeekDragOptions) => {
  const columns = () => [...(hours.current?.querySelectorAll<HTMLElement>('[data-day]') ?? [])]

  const placeAt = (at: Point): Place | null => {
    const column = columns().find((item) => {
      const { left, right } = item.getBoundingClientRect()
      return at.x >= left && at.x < right
    })
    if (!column?.dataset.day) return null
    const day = fromDateKey(column.dataset.day)
    if (hours.current && isIn(hours.current.getBoundingClientRect(), at)) {
      return { day, minute: ((at.y - column.getBoundingClientRect().top) / hourPx) * 60 }
    }
    return anyTime.current && isIn(anyTime.current.getBoundingClientRect(), at)
      ? { day, minute: null }
      : null
  }

  const resolve = ({ listed, from, isEnd }: Grab, at: Point): Move | null => {
    const place = placeAt(at)
    if (!place) return null
    const start = occurrenceDraft(listed)
    if (isEnd) {
      return place.minute === null
        ? null
        : { listed, draft: endingAt(start, from.day, place.minute) }
    }
    const days = daysBetween(from.day, place.day)
    if (place.minute === null) {
      return from.minute === null ? { listed, draft: shiftedBy(start, { days }) } : null
    }
    if (from.minute === null) {
      return isSeveralDays({ ...start, skippedDates: [] })
        ? null
        : { listed, draft: atTimeOf(start, place.day, place.minute) }
    }
    const steps = Math.round((place.minute - from.minute) / MOVE_STEP_MINUTES)
    return { listed, draft: shiftedBy(start, { days, minutes: steps * MOVE_STEP_MINUTES }) }
  }

  const drag = useCalendarDrag<Grab>({
    resolve,
    onPropose: propose,
    onDrop: drop,
    onCancel: cancel,
    scroller: hours,
  })

  return {
    isDragging: drag.isDragging,
    holder: drag.holder,
    /** Takes hold of an event, or of its bottom edge. */
    grab: (event: PointerEvent<HTMLElement>, listed: Move['listed'], isEnd = false) => {
      const from = placeAt({ x: event.clientX, y: event.clientY })
      if (from) drag.grab(event, { listed, from, isEnd })
    },
  }
}

export type CalendarWeekDragState = ReturnType<typeof useCalendarWeekDrag>
