import { MoonIcon } from 'lucide-react'
import { holidayOn } from '../../domain/calendar-holiday.entity'
import { cn } from '@/lib/utils'

/** Both in words, for the label of a button that stands for a day. */
export const dayNotes = (day: Date, isFree: boolean) =>
  [holidayOn(day), isFree && 'evening free for both'].filter(Boolean).map((note) => `, ${note}`)

type CalendarDayNotesProps = {
  day: Date
  /** Whether to say that neither of us has plans that evening. */
  isFree?: boolean
  className?: string
}

/** What a day is besides its events: a public holiday, and an evening with nothing planned. */
export const CalendarDayNotes = ({ day, isFree = false, className }: CalendarDayNotesProps) => {
  const holiday = holidayOn(day)
  if (!holiday && !isFree) return null
  return (
    <div className={cn('text-xs leading-4 font-normal text-muted-foreground', className)}>
      {holiday && <p className="line-clamp-2">{holiday}</p>}
      {isFree && (
        <p className="flex items-center gap-1">
          <MoonIcon aria-hidden className="size-3 shrink-0" />
          both free
        </p>
      )}
    </div>
  )
}
