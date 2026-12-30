import {
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  type KeyboardEvent as PressEvent,
} from 'react'
import type { EventDraft } from '../../domain/calendar-event.entity'
import { MOVE_STEP_MINUTES, occurrenceDraft, shiftedBy } from '../../domain/calendar-move.entity'
import type { Move } from './use-calendar-move.hook'

type Step = { days?: number; minutes?: number }

const SIDEWAYS: Record<string, Step> = { ArrowLeft: { days: -1 }, ArrowRight: { days: 1 } }

/** What the arrows do, with Alt held: a day sideways, and up and down a quarter hour or a week. */
export const HOUR_STEPS: Record<string, Step> = {
  ...SIDEWAYS,
  ArrowUp: { minutes: -MOVE_STEP_MINUTES },
  ArrowDown: { minutes: MOVE_STEP_MINUTES },
}
export const MONTH_STEPS: Record<string, Step> = {
  ...SIDEWAYS,
  ArrowUp: { days: -7 },
  ArrowDown: { days: 7 },
}

type MoveKeysOptions = {
  steps: Record<string, Step>
  onPropose: (move: Move) => void
  onDrop: () => void
  onCancel: () => void
}

/**
 * Moving with the keyboard: hold Alt and press the arrows on an event. Letting go of Alt drops it,
 * Escape puts it back. The rest is listened for on the window, as the event is drawn afresh in
 * another column while it moves, which loses the focus.
 */
export const useCalendarMoveKeys = ({ steps, onPropose, onDrop, onCancel }: MoveKeysOptions) => {
  const [isMoving, setIsMoving] = useState(false)
  const held = useRef<Move | null>(null)

  const go = (listed: Move['listed'], from: EventDraft, step: Step) => {
    held.current = { listed, draft: shiftedBy(from, step) }
    onPropose(held.current)
  }

  const end = () => {
    held.current = null
    setIsMoving(false)
  }

  const onDown = useEffectEvent((event: KeyboardEvent) => {
    const { current } = held
    const step = steps[event.key]
    if (!current) return
    if (event.key === 'Escape') {
      end()
      onCancel()
    } else if (event.altKey && step) go(current.listed, current.draft, step)
    else return
    event.preventDefault()
    event.stopPropagation()
  })

  const onUp = useEffectEvent((event: KeyboardEvent) => {
    if (event.key !== 'Alt' || !held.current) return
    // On Windows, Alt on its own goes to the browser's menu.
    event.preventDefault()
    end()
    onDrop()
  })

  const giveUp = useEffectEvent(() => {
    end()
    onCancel()
  })

  useEffect(() => {
    if (!isMoving) return
    const down = (event: KeyboardEvent) => onDown(event)
    const up = (event: KeyboardEvent) => onUp(event)
    const blur = () => giveUp()
    window.addEventListener('keydown', down, { capture: true })
    window.addEventListener('keyup', up, { capture: true })
    window.addEventListener('blur', blur)
    return () => {
      window.removeEventListener('keydown', down, { capture: true })
      window.removeEventListener('keyup', up, { capture: true })
      window.removeEventListener('blur', blur)
    }
  }, [isMoving])

  return {
    isMoving,
    /** For an event's `onKeyDown`. */
    startMove: (event: PressEvent, listed: Move['listed']) => {
      const step = steps[event.key]
      if (!event.altKey || !step || held.current) return
      // Alt with an arrow is Back or Forward in some browsers.
      event.preventDefault()
      go(listed, occurrenceDraft(listed), step)
      setIsMoving(true)
    },
  }
}

export type CalendarMoveKeysState = ReturnType<typeof useCalendarMoveKeys>
