import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { DRAG_STARTS_AFTER_PX } from '../../domain/calendar.constants'
import { slotBetween, type Slot } from '../../domain/calendar-week-layout.entity'

const DAY_MINUTES = 24 * 60

type SlotPickOptions = {
  hourPx: number
  onPick: (slot: Slot) => void
}

type Press = { day: Date; pointerId: number; isTouch: boolean; y: number; top: number }

const minuteAt = (y: number, { top }: Press, hourPx: number) =>
  Math.min(DAY_MINUTES - 1, Math.max(0, ((y - top) / hourPx) * 60))

/**
 * Picks a time in the empty space of an hour grid: a click takes an hour from the half hour under
 * it, and dragging takes as long as it covers. A finger only taps, because dragging it scrolls.
 */
export const useCalendarSlotPick = ({ hourPx, onPick }: SlotPickOptions) => {
  const press = useRef<Press | null>(null)
  const [picking, setPicking] = useState<Slot | null>(null)
  const isPicking = picking !== null

  const stop = () => {
    press.current = null
    setPicking(null)
  }

  useEffect(() => {
    if (!isPicking) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      press.current = null
      setPicking(null)
    }
    // Before the panel's own Escape, which would close what is open beside the grid.
    document.addEventListener('keydown', onKey, { capture: true })
    return () => document.removeEventListener('keydown', onKey, { capture: true })
  }, [isPicking])

  const isDragged = (from: Press, clientY: number) =>
    Math.abs(clientY - from.y) >= DRAG_STARTS_AFTER_PX

  const slotAt = (from: Press, clientY: number) => {
    const pressed = minuteAt(from.y, from, hourPx)
    return isDragged(from, clientY)
      ? slotBetween(from.day, pressed, minuteAt(clientY, from, hourPx))
      : slotBetween(from.day, pressed)
  }

  /** For the column of one day, whose top is midnight. */
  const handlers = (day: Date) => ({
    onPointerDown: (event: PointerEvent<HTMLElement>) => {
      if (event.button !== 0 || event.target !== event.currentTarget) return
      const { top } = event.currentTarget.getBoundingClientRect()
      const isTouch = event.pointerType === 'touch'
      press.current = { day, pointerId: event.pointerId, isTouch, y: event.clientY, top }
      if (!isTouch) event.currentTarget.setPointerCapture?.(event.pointerId)
    },
    onPointerMove: (event: PointerEvent<HTMLElement>) => {
      const { current } = press
      if (!current || current.isTouch || current.pointerId !== event.pointerId) return
      if (isPicking || isDragged(current, event.clientY)) {
        setPicking(slotAt(current, event.clientY))
      }
    },
    onPointerUp: (event: PointerEvent<HTMLElement>) => {
      const { current } = press
      if (!current || current.pointerId !== event.pointerId) return
      stop()
      if (current.isTouch && isDragged(current, event.clientY)) return
      onPick(slotAt(current, event.clientY))
    },
    onPointerCancel: stop,
  })

  return { picking, handlers }
}
