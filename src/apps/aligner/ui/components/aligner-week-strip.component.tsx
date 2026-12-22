import Link from 'next/link'
import { calendarWeek, goalCount, type CalendarInput } from '../../domain/aligner-calendar.entity'
import { formatDay, formatShortDay, isSameDay } from '../../domain/aligner-day.entity'
import { AlignerCalendarDay, bandEdges } from './aligner-calendar-day.component'

type AlignerWeekStripProps = {
  input: CalendarInput
  /** The day on screen; the strip shows its week. Today when left out. */
  day?: Date
}

/**
 * Monday to Sunday of the week of the day on screen as faces, so Today's arrows move it a week
 * at a time (feedback, 22 Dec). The whole strip opens the month on Progress.
 */
export const AlignerWeekStrip = ({ input, day = input.now }: AlignerWeekStripProps) => {
  const days = calendarWeek(input, day)
  const edges = bandEdges(days)
  const { onGoal, rated } = goalCount(days)
  const monday = days[0]?.date ?? day
  const isThisWeek = days.some(({ date }) => isSameDay(date, input.now))
  const name = isThisWeek ? 'This week' : `Week of ${formatDay(monday)}`
  const label =
    rated === 0
      ? `${name}. Open the month`
      : `${name}: ${onGoal} of ${rated} days on goal. Open the month`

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
