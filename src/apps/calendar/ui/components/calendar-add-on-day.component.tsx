import { PlusIcon } from 'lucide-react'
import { slotOn } from '../../domain/calendar-new-event.entity'
import type { CalendarPanelState } from '../hooks/use-calendar-panel.hook'
import { Button } from '@/lib/ui/button'

type CalendarAddOnDayProps = Pick<CalendarPanelState, 'onAdd'> & { day: Date; now: Date }

/** Opens the event form, empty but for the day. */
export const CalendarAddOnDay = ({ day, now, onAdd }: CalendarAddOnDayProps) => (
  <Button
    variant="secondary"
    className="h-11 w-full shrink-0 text-sm"
    onClick={(press) => onAdd(slotOn(day, now), press.currentTarget)}
  >
    <PlusIcon aria-hidden />
    Add on this day
  </Button>
)
