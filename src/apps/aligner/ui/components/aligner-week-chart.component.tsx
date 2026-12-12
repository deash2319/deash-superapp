import {
  addDays,
  formatDay,
  formatHoursMinutes,
  formatShortDay,
  startOfDay,
} from '../../domain/aligner-day.entity'
import type { OutBreak } from '../../domain/aligner-out-break.entity'
import type { Treatment } from '../../domain/aligner-treatment.entity'
import { wearDay } from '../../domain/aligner-wear-day.entity'
import { cn } from '@/lib/utils'

const DAY_MINUTES = 24 * 60

type AlignerWeekChartProps = { treatment: Treatment; breaks: readonly OutBreak[]; now: Date }

/** Hours worn on each of the last seven days, against the daily goal. */
export const AlignerWeekChart = ({ treatment, breaks, now }: AlignerWeekChartProps) => {
  const goalMinutes = treatment.goalHours * 60
  const week = Array.from({ length: 7 }, (_, index) => {
    const day = addDays(startOfDay(now), index - 6)
    const { wornMinutes } = wearDay({ day, treatmentStartedAt: treatment.startedAt, breaks, now })
    return { day, wornMinutes, isToday: index === 6 }
  })

  return (
    <>
      <ul className="relative flex h-40 items-end gap-2">
        <li
          aria-hidden
          className="pointer-events-none absolute inset-x-0 border-t border-dashed border-(--aligner-highlight)"
          style={{ bottom: `${(goalMinutes / DAY_MINUTES) * 100}%` }}
        />
        {week.map(({ day, wornMinutes, isToday }) => (
          <li
            key={day.getTime()}
            aria-label={`${formatDay(day)}: ${formatHoursMinutes(wornMinutes)}`}
            className="flex h-full flex-1 flex-col items-center justify-end gap-1"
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
              style={{ height: `${(wornMinutes / DAY_MINUTES) * 100}%` }}
            />
            <span aria-hidden className="type-caption">
              {formatShortDay(day)}
            </span>
          </li>
        ))}
      </ul>
      <p className="type-caption">Dashed line: your {treatment.goalHours}h goal</p>
    </>
  )
}
