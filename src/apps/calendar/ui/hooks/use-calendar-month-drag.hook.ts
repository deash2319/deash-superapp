import type { PointerEvent, RefObject } from 'react'
import { daysBetween, fromDateKey } from '../../domain/calendar-day.entity'
import { occurrenceDraft, shiftedBy } from '../../domain/calendar-move.entity'
import { useCalendarDrag, type Point } from './use-calendar-drag.hook'
import type { CalendarMoveState, Move } from './use-calendar-move.hook'

type MonthDragOptions = Pick<CalendarMoveState, 'propose' | 'drop' | 'cancel'> & {
  /** The box that holds the month's cells. */
  cells: RefObject<HTMLElement | null>
}

/** Dragging in the laptop's Month: to another day. The time stays, and several days move whole. */
export const useCalendarMonthDrag = ({ cells, propose, drop, cancel }: MonthDragOptions) => {
  const dayAt = ({ x, y }: Point): Date | null => {
    const cell = [...(cells.current?.querySelectorAll<HTMLElement>('[data-day]') ?? [])].find(
      (item) => {
        const { left, right, top, bottom } = item.getBoundingClientRect()
        return x >= left && x < right && y >= top && y < bottom
      },
    )
    return cell?.dataset.day ? fromDateKey(cell.dataset.day) : null
  }

  const drag = useCalendarDrag<{ listed: Move['listed']; from: Date }>({
    resolve: ({ listed, from }, at) => {
      const day = dayAt(at)
      return (
        day && {
          listed,
          draft: shiftedBy(occurrenceDraft(listed), { days: daysBetween(from, day) }),
        }
      )
    },
    onPropose: propose,
    onDrop: drop,
    onCancel: cancel,
    scroller: cells,
  })

  return {
    isDragging: drag.isDragging,
    holder: drag.holder,
    /** Takes hold of an event by the day that is under the pointer. */
    grab: (event: PointerEvent<HTMLElement>, listed: Move['listed']) => {
      const from = dayAt({ x: event.clientX, y: event.clientY })
      if (from) drag.grab(event, { listed, from })
    },
  }
}

export type CalendarMonthDragState = ReturnType<typeof useCalendarMonthDrag>
