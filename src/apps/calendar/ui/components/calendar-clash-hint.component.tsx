import { CalendarClockIcon } from 'lucide-react'
import { clashesWith, clashLabel } from '../../domain/calendar-clash.entity'
import type { CalendarEvent, EventDraft } from '../../domain/calendar-event.entity'
import { useCalendarStore } from '../hooks/use-calendar-store.hook'
import { cn } from '@/lib/utils'

type CalendarClashHintProps = {
  /** The plan as it stands; null while it can't be read. */
  draft: EventDraft | null
  /** The event being changed, which can't clash with itself. */
  editing?: Pick<CalendarEvent, 'id' | 'skippedDates'>
  className?: string
}

/** "You have dinner at 7pm", next to a plan at the same time. It never stops anyone. */
export const CalendarClashHint = ({ draft, editing, className }: CalendarClashHintProps) => {
  const { data, now } = useCalendarStore()
  const clash =
    draft &&
    clashesWith(draft, {
      events: data.events,
      badges: data.badges,
      now,
      ignoreId: editing?.id,
      skippedDates: editing?.skippedDates,
    })
  return (
    // Always there, so a screen reader hears the words when they come.
    <p
      role="status"
      className={cn(
        clash && 'flex items-start gap-1.5 text-(--calendar-clash)',
        clash && className,
      )}
    >
      {clash && (
        <>
          <CalendarClockIcon aria-hidden className="mt-[0.125em] size-[1.1em] shrink-0" />
          {clashLabel(clash, draft, { badges: data.badges, userId: data.userId })}
        </>
      )}
    </p>
  )
}
