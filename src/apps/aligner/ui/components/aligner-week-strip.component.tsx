import Link from 'next/link'
import { calendarWeek, goalCount, type CalendarInput } from '../../domain/aligner-calendar.entity'
import { formatShortDay } from '../../domain/aligner-day.entity'
import { AlignerCalendarDay, bandEdges } from './aligner-calendar-day.component'

type AlignerWeekStripProps = { input: CalendarInput }

/** Monday to Sunday of this week as faces; the whole strip opens the month on Progress. */
export const AlignerWeekStrip = ({ input }: AlignerWeekStripProps) => {
  const days = calendarWeek(input)
  const edges = bandEdges(days)
  const { onGoal, rated } = goalCount(days)
  const label =
    rated === 0
      ? 'This week. Open the month'
      : `This week: ${onGoal} of ${rated} days on goal. Open the month`

  return (
    <Link href="/aligner/progress" aria-label={label} className="flex flex-col gap-1">
      <div aria-hidden className="grid grid-cols-7 text-center type-caption">
        {days.map(({ date }) => (
          <span key={date.getTime()}>{formatShortDay(date)}</span>
        ))}
      </div>
      <div className="grid grid-cols-7">
        {days.map((day, index) => (
          <AlignerCalendarDay
            key={day.date.getTime()}
            day={day}
            goalHours={input.treatment.goalHours}
            isBandStart={edges[index]?.isBandStart ?? false}
            isBandEnd={edges[index]?.isBandEnd ?? false}
          />
        ))}
      </div>
    </Link>
  )
}
