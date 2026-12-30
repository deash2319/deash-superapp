import { ChevronLeftIcon, ChevronRightIcon } from 'lucide-react'
import { Button } from '@/lib/ui/button'

type CalendarArrowsProps = {
  /** What one step is: "month" or "week". */
  unit: 'month' | 'week'
  onMove: (by: -1 | 1) => void
  className?: string
}

/** The way to the month or week before and after. */
export const CalendarArrows = ({ unit, onMove, className = 'size-10' }: CalendarArrowsProps) => (
  <>
    <Button
      variant="ghost"
      size="icon"
      className={className}
      aria-label={`Previous ${unit}`}
      onClick={() => onMove(-1)}
    >
      <ChevronLeftIcon />
    </Button>
    <Button
      variant="ghost"
      size="icon"
      className={className}
      aria-label={`Next ${unit}`}
      onClick={() => onMove(1)}
    >
      <ChevronRightIcon />
    </Button>
  </>
)
