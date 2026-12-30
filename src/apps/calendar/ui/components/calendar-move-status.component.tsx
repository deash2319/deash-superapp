import { timeLabel } from '../../domain/calendar-label.entity'
import { moveLabel } from '../../domain/calendar-move.entity'
import type { CalendarMoveState } from '../hooks/use-calendar-move.hook'
import { cn } from '@/lib/utils'
import { CalendarClashHint } from './calendar-clash-hint.component'

/** What `aria-describedby` of an event that can be moved points to. */
export const MOVE_HELP_ID = 'calendar-move-help'

/**
 * Where the event being moved would go, at the foot of the view: "dinner: Fri, Jan 1, 7:30pm to
 * 9pm", with what is on then. A screen reader reads every step out.
 */
export const CalendarMoveStatus = ({ moving }: { moving: CalendarMoveState }) => {
  // Its question says the same once it is let go.
  const move = moving.isAsking ? null : moving.move
  const draft = move?.draft
  const until = draft && !draft.isAllDay && !draft.dayPeriod && draft.endsAt
  return (
    <>
      <p id={MOVE_HELP_ID} hidden>
        Drag it, or hold Alt and press the arrow keys, to move it.
      </p>
      <div
        className={cn(
          'pointer-events-none',
          move &&
            'absolute inset-x-0 bottom-4 z-30 mx-auto w-fit max-w-[90%] rounded-(--radius) border bg-popover px-4 py-2.5 text-sm text-popover-foreground shadow-xl',
        )}
      >
        <p role="status" aria-label="Moving">
          {move && draft && (
            <>
              <span className="font-medium">{draft.title}</span>
              {`: ${moveLabel(draft)}${until ? `–${timeLabel({ ...draft, startsAt: until, endsAt: null })}` : ''}`}
            </>
          )}
        </p>
        <CalendarClashHint draft={draft ?? null} editing={move?.listed.event} />
      </div>
    </>
  )
}
