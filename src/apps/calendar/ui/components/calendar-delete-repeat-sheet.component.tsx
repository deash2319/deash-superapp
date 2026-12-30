import type { EventOnDay } from '../../domain/calendar-event.entity'
import { recurrenceLabel, weekdayDate } from '../../domain/calendar-label.entity'
import { useCalendarDeleteOne } from '../hooks/use-calendar-delete-one.hook'
import { useCalendarDelete } from '../hooks/use-calendar-delete.hook'
import { Button } from '@/lib/ui/button'
import { Sheet } from '@/lib/ui/sheet'

type CalendarDeleteRepeatSheetProps = {
  /** The repeat whose ✕ was tapped; null keeps the sheet closed. */
  opened: EventOnDay | null
  onClose: () => void
}

/** Asks whether ✕ on a repeating event means this day or the whole series. */
export const CalendarDeleteRepeatSheet = ({ opened, onClose }: CalendarDeleteRepeatSheetProps) => {
  const deleteOne = useCalendarDeleteOne()
  const deleteEvents = useCalendarDelete()
  if (!opened) return null
  const { event, day } = opened

  return (
    <Sheet
      open
      onOpenChange={(open) => !open && onClose()}
      title={`Delete ${event.title}?`}
      description={recurrenceLabel(event)}
    >
      <div className="flex flex-col gap-2">
        <Button
          size="block"
          onClick={() => {
            deleteOne(event, day)
            onClose()
          }}
        >
          Just this one ({weekdayDate(day)})
        </Button>
        <Button
          size="block"
          variant="ghost"
          className="text-destructive"
          onClick={() => {
            deleteEvents([event.id])
            onClose()
          }}
        >
          The whole series
        </Button>
        <Button size="block" variant="secondary" onClick={onClose}>
          Cancel
        </Button>
      </div>
    </Sheet>
  )
}
