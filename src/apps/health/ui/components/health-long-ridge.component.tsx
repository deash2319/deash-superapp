'use client'

import { useSize } from '@/lib/ui/use-size.hook'
import { daysBetween, shortDay, type DayKey } from '../../domain/health-day.entity'
import type { RunningDay } from '../../domain/health-log.entity'
import { inWeeks } from '../../domain/health-range.entity'
import { against, amount } from '../../domain/health-words.entity'
import { groundUnder, lineThrough, type Point } from './health-chart-paths'

type HealthLongRidgeProps = {
  days: readonly DayKey[]
  mine: readonly RunningDay[]
  other: { name: string; days: readonly RunningDay[] } | null
}

const RIGHT = 104

/** One running total over the chosen dates, straight from day to day. */
export const HealthLongRidge = (props: HealthLongRidgeProps) => {
  const { ref, size } = useSize<HTMLDivElement>({ width: 900, height: 560 })
  return (
    <div ref={ref} className="relative min-h-[20rem] flex-1">
      {size && <Drawing {...props} width={size.width} height={size.height} />}
    </div>
  )
}

const STEPS = [250, 500, 1000, 2000, 2500, 5000]

const Drawing = ({
  days,
  mine,
  other,
  width,
  height,
}: HealthLongRidgeProps & { width: number; height: number }) => {
  const right = width - RIGHT
  const start = days[0] ?? ''
  const values = [0, ...mine.map(({ total }) => total), ...(other?.days ?? []).map((d) => d.total)]
  const low = Math.min(-500, ...values)
  const high = Math.max(100, ...values)
  const top = 18
  const y = (value: number) => top + ((high - value) * (height - 54 - top)) / (high - low)
  const x = (day: DayKey, end = 1) => ((daysBetween(start, day) + end) * right) / days.length
  const pointsOf = (running: readonly RunningDay[]): Point[] => {
    const first = running[0]
    if (!first) return []
    return [[x(first.day, 0), y(0)], ...running.map(({ day, total }): Point => [x(day), y(total)])]
  }
  const step = STEPS.find((one) => (high - low) / one < 6) ?? 10_000
  const marks = Array.from(
    { length: Math.floor(high / step) + Math.floor(-low / step) },
    (_, index) =>
      index < Math.floor(-low / step)
        ? -step * (index + 1)
        : step * (index + 1 - Math.floor(-low / step)),
  )
  const weeks = inWeeks(days)
  const every = weeks.length > 40 ? 8 : weeks.length > 14 ? 4 : weeks.length > 6 ? 2 : 1
  const points = pointsOf(mine)
  const end = points.at(-1)
  const theirs = pointsOf(other?.days ?? [])
  const theirEnd = theirs.at(-1)
  return (
    <svg
      width={width}
      height={height}
      role="img"
      aria-label={`Running total over these dates: ${against(mine.at(-1)?.total ?? 0)}`}
      className="absolute inset-0 text-sm"
    >
      <path d={groundUnder(lineThrough(points), points, height)} fill="var(--health-hill-before)" />
      {marks.map((value) => (
        <g key={value}>
          <line x2={right} y1={y(value)} y2={y(value)} stroke="var(--border)" />
          <text x={10} y={y(value) - 6} fill="var(--muted-foreground)">
            {against(value)}
          </text>
        </g>
      ))}
      <line
        x2={right}
        y1={y(0)}
        y2={y(0)}
        stroke="var(--foreground)"
        strokeWidth={1.5}
        strokeDasharray="2 6"
        strokeLinecap="round"
      />
      <text x={right + 10} y={y(0) + 4} fill="var(--muted-foreground)">
        On target
      </text>
      {weeks.map((week, index) => {
        const at = x(week[0] ?? start, 0)
        return (
          <g key={week[0]}>
            {index > 0 && <line x1={at} x2={at} y1={top} y2={height - 32} stroke="var(--border)" />}
            {index % every === 0 && (
              <text x={at + 8} y={height - 12} fill="var(--muted-foreground)">
                {shortDay(week[0] ?? start)}
              </text>
            )}
          </g>
        )
      })}
      {other && theirEnd && (
        <>
          <path
            d={lineThrough(theirs)}
            fill="none"
            stroke="var(--health-other)"
            strokeWidth={3.5}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <EndLabel
            point={theirEnd}
            name={other.name}
            total={other.days.at(-1)?.total ?? 0}
            color="var(--health-other)"
          />
        </>
      )}
      {end && (
        <>
          <path
            d={lineThrough(points)}
            fill="none"
            stroke="var(--health-me)"
            strokeWidth={4}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d={`M${end[0]} ${end[1]}v-44l26 10l-26 10`}
            fill="var(--health-me)"
            stroke="var(--health-me)"
            strokeWidth={2.5}
            strokeLinejoin="round"
          />
          <EndLabel
            point={end}
            name={other ? 'You' : null}
            total={mine.at(-1)?.total ?? 0}
            color="var(--health-me)"
          />
        </>
      )}
    </svg>
  )
}

type EndLabelProps = { point: Point; name: string | null; total: number; color: string }

const EndLabel = ({ point: [x, y], name, total, color }: EndLabelProps) => (
  <>
    <circle cx={x} cy={y} r={6.5} fill={color} stroke="var(--popover)" strokeWidth={2.5} />
    {name && (
      <text x={x + 12} y={y + 4} fill="var(--muted-foreground)">
        {name}
      </text>
    )}
    <text
      x={x + 12}
      y={y + (name ? 21 : 5)}
      fill="var(--foreground)"
      className="text-[15px] font-semibold"
    >
      {amount(total)}
      {total > 0 ? ' over' : ''}
    </text>
  </>
)
