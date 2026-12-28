import {
  addDays,
  formatDay,
  formatHoursMinutes,
  formatShortDay,
  isSameDay,
  startOfDay,
} from '../../domain/aligner-day.entity'
import type { OutBreak } from '../../domain/aligner-out-break.entity'
import type { Treatment } from '../../domain/aligner-treatment.entity'
import { wearDay } from '../../domain/aligner-wear-day.entity'
import { cn } from '@/lib/utils'

const DAY_MINUTES = 24 * 60

/** How far up the plot a number of minutes reaches, as a CSS percentage of a 24-hour day. */
export const plotHeight = (minutes: number) =>
  `${(Math.min(Math.max(minutes, 0), DAY_MINUTES) / DAY_MINUTES) * 100}%`

type AlignerWeekChartProps = {
  treatment: Treatment
  breaks: readonly OutBreak[]
  now: Date
  /** The last of the seven days shown, such as the end of a tray's first week; today by default. */
  endDay?: Date
}

/** Hours worn on each of seven days, the last seven unless an end day is given, against the goal. */
export const AlignerWeekChart = ({
  treatment,
  breaks,
  now,
  endDay = now,
}: AlignerWeekChartProps) => {
  const goalMinutes = treatment.goalHours * 60
  const week = Array.from({ length: 7 }, (_, index) => {
    const day = addDays(startOfDay(endDay), index - 6)
    const { wornMinutes } = wearDay({ day, treatmentStartedAt: treatment.startedAt, breaks, now })
    return { day, wornMinutes, isToday: isSameDay(day, now) }
  })
  const first = week[0]?.day ?? endDay
  const last = week.at(-1)?.day ?? endDay
  const endsToday = isSameDay(last, now)

  // The bars and the goal line share one plot of fixed height, and the day names sit in their
  // own row below it, so a bar of the goal's length ends exactly on the line.
  return (
    <>
      <div className="flex flex-col gap-1">
        <ul data-testid="aligner-week-plot" className="relative flex h-36 items-end gap-2">
          <li
            aria-hidden
            data-testid="aligner-goal-line"
            className="pointer-events-none absolute inset-x-0 border-t border-dashed border-(--aligner-highlight)"
            style={{ bottom: plotHeight(goalMinutes) }}
          />
          {week.map(({ day, wornMinutes, isToday }) => (
            <li
              key={day.getTime()}
              aria-label={`${formatDay(day)}: ${formatHoursMinutes(wornMinutes)}`}
              className="flex h-full flex-1 items-end"
            >
              <div
                className={cn(
                  'w-full rounded-t-md',
                  isToday
                    ? 'bg-(--aligner-highlight)'
                    : wornMinutes >= goalMinutes
                      ? 'bg-primary'
                      : 'bg-(--aligner-short)',
                )}
                style={{ height: plotHeight(wornMinutes) }}
              />
            </li>
          ))}
        </ul>
        <div aria-hidden className="flex gap-2">
          {week.map(({ day }) => (
            <span key={day.getTime()} className="flex-1 text-center type-caption">
              {formatShortDay(day)}
            </span>
          ))}
        </div>
      </div>
      {!endsToday && (
        <p className="type-caption" aria-live="polite">
          {formatDay(first)} to {formatDay(last)}
        </p>
      )}
      <p className="type-caption">Dashed line: your {treatment.goalHours}h goal</p>
    </>
  )
}
