import {
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  type MouseEvent,
  type PointerEvent as PressEvent,
  type RefObject,
} from 'react'
import type { EventDraft } from '../../domain/calendar-event.entity'
import { DRAG_STARTS_AFTER_PX } from '../../domain/calendar.constants'
import type { Move } from './use-calendar-move.hook'

export type Point = { x: number; y: number }

type DragOptions<G> = {
  /** What was pressed would become this if it were let go here; null where it can't go. */
  resolve: (grab: G, at: Point) => { listed: Move['listed']; draft: EventDraft } | null
  onPropose: (move: Move | null) => void
  onDrop: () => void
  onCancel: () => void
  /** Scrolls by itself while the pointer is held near its top or bottom. */
  scroller?: RefObject<HTMLElement | null>
}

type Press<G> = { grab: G; pointerId: number; from: Point }

const SCROLL_EDGE_PX = 32
const SCROLL_STEP_PX = 8

/**
 * Dragging with a mouse, a trackpad or a pen, in pointer events. It starts after a few pixels, so a
 * click still opens; Escape, or letting go where the event can't be, puts it back. A finger scrolls
 * instead, and on a phone the form does the same job.
 */
export const useCalendarDrag = <G>(options: DragOptions<G>) => {
  const [press, setPress] = useState<Press<G> | null>(null)
  const [isDragging, setIsDragging] = useState(false)
  const at = useRef<Point>({ x: 0, y: 0 })
  const dragging = useRef(false)
  const justDropped = useRef(false)

  const end = () => {
    if (dragging.current) justDropped.current = true
    dragging.current = false
    setIsDragging(false)
    setPress(null)
  }

  const step = useEffectEvent(() => {
    if (press) options.onPropose(options.resolve(press.grab, at.current))
  })

  const onMove = useEffectEvent((event: PointerEvent) => {
    if (!press || event.pointerId !== press.pointerId) return
    at.current = { x: event.clientX, y: event.clientY }
    const { x, y } = press.from
    if (!dragging.current) {
      if (Math.hypot(event.clientX - x, event.clientY - y) < DRAG_STARTS_AFTER_PX) return
      dragging.current = true
      setIsDragging(true)
    }
    step()
  })

  const onUp = useEffectEvent((event: PointerEvent) => {
    if (!press || event.pointerId !== press.pointerId) return
    const wasDragging = dragging.current
    end()
    if (wasDragging) options.onDrop()
  })

  const giveUp = useEffectEvent(() => {
    const wasDragging = dragging.current
    end()
    if (wasDragging) options.onCancel()
  })

  const onKey = useEffectEvent((event: KeyboardEvent) => {
    if (event.key !== 'Escape' || !dragging.current) return
    // Only the drag ends; what is open beside it stays.
    event.preventDefault()
    event.stopPropagation()
    giveUp()
  })

  const scrollAtEdge = useEffectEvent(() => {
    const box = options.scroller?.current
    if (!dragging.current || !box) return
    const { top, bottom } = box.getBoundingClientRect()
    const { y } = at.current
    const by =
      y > top && y < top + SCROLL_EDGE_PX
        ? -SCROLL_STEP_PX
        : y < bottom && y > bottom - SCROLL_EDGE_PX
          ? SCROLL_STEP_PX
          : 0
    const before = box.scrollTop
    if (by !== 0) box.scrollBy(0, by)
    if (box.scrollTop !== before) step()
  })

  const isPressed = press !== null
  useEffect(() => {
    if (!isPressed) return
    const move = (event: PointerEvent) => onMove(event)
    const up = (event: PointerEvent) => onUp(event)
    const cancel = () => giveUp()
    const key = (event: KeyboardEvent) => onKey(event)
    let frame = 0
    const loop = () => {
      scrollAtEdge()
      frame = requestAnimationFrame(loop)
    }
    loop()
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', cancel)
    window.addEventListener('blur', cancel)
    document.addEventListener('keydown', key, { capture: true })
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', cancel)
      window.removeEventListener('blur', cancel)
      document.removeEventListener('keydown', key, { capture: true })
    }
  }, [isPressed])

  return {
    isDragging,
    /** Takes hold of something: call it from `onPointerDown`. */
    grab: (event: PressEvent, grab: G) => {
      if (event.button !== 0 || event.pointerType === 'touch') return
      event.stopPropagation()
      const from = { x: event.clientX, y: event.clientY }
      at.current = from
      setPress({ grab, pointerId: event.pointerId, from })
    },
    /** For what holds the events: the click that comes with letting go must not open one. */
    holder: {
      onPointerDownCapture: () => {
        justDropped.current = false
      },
      onClickCapture: (event: MouseEvent) => {
        // The keyboard's click has no count, and is never a drag's.
        if (!justDropped.current || event.detail === 0) return
        justDropped.current = false
        event.preventDefault()
        event.stopPropagation()
      },
    },
  }
}
