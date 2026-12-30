import { recurrenceLabel, weekdayDate } from '../../domain/calendar-label.entity'
import { moveLabel } from '../../domain/calendar-move.entity'
import type { CalendarMoveState } from '../hooks/use-calendar-move.hook'
import { Button } from '@/lib/ui/button'
import { Sheet } from '@/lib/ui/sheet'

/** Asks whether a moved repeat means this day or every one of them. */
export const CalendarMoveRepeatSheet = ({ moving }: { moving: CalendarMoveState }) => {
  const { move, isAsking, keep, cancel } = moving
  if (!move || !isAsking) return null
  const { listed, draft } = move
  return (
    <Sheet
      open
      onOpenChange={(open) => !open && cancel()}
      title={`Move ${draft.title}?`}
      description={`${recurrenceLabel(listed.event)}. From ${weekdayDate(listed.day)} to ${moveLabel(draft)}.`}
    >
      <div className="flex flex-col gap-2">
        <Button size="block" onClick={() => keep('one')}>
          Just this one
        </Button>
        <Button size="block" variant="secondary" onClick={() => keep('every')}>
          Every one (past ones move too)
        </Button>
        <Button size="block" variant="ghost" onClick={cancel}>
          Cancel
        </Button>
      </div>
    </Sheet>
  )
}
