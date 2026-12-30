'use client'

import { useSize } from '@/lib/ui/use-size.hook'
import { daysBetween } from '../../domain/fitness-body-entry.entity'
import type { InjurySpan } from '../../domain/fitness-body-findings.entity'
import { shortDay } from '../../domain/fitness-day.entity'
import { injuryName } from '../../domain/fitness-injury.entity'

const LEFT = 220
const RIGHT = 110
const ROW = 29

type InjuryTimelineProps = {
  spans: readonly InjurySpan[]
  /** Every second Monday shown, oldest first; the first one is where the chart starts. */
  mondays: readonly string[]
  today: string
}

/** A bar for as long as each injury lasted, with a dot for each workout that loaded it. */
export const InjuryTimeline = ({ spans, mondays, today }: InjuryTimelineProps) => {
  const { ref, size } = useSize<HTMLDivElement>({ width: 1100, height: 100 })
  const from = mondays[0] ?? today
  const width = size?.width ?? 0
  const days = daysBetween(from, today) + 1
  const x = (day: string) =>
    LEFT + (Math.max(0, daysBetween(from, day)) / days) * (width - LEFT - RIGHT)
  const height = spans.length * ROW + 22

  return (
    <div ref={ref}>
      {size && (
        <svg
          width={width}
          height={height}
          role="img"
          aria-label={spans
            .map(
              ({ injury, loads }) =>
                `${injuryName(injury)}, ${injury.level}, ${
                  injury.healedOn
                    ? `healed ${shortDay(injury.healedOn)}`
                    : `since ${shortDay(injury.startedOn)}`
                }: loaded by ${loads.length} ${loads.length === 1 ? 'workout' : 'workouts'}`,
            )
            .join('. ')}
          fontSize={13}
        >
          {mondays.map((day) => (
            <g key={day}>
              <line
                x1={x(day)}
                x2={x(day)}
                y1={0}
                y2={height - 20}
                stroke="var(--foreground)"
                strokeOpacity={0.18}
              />
              <text x={x(day)} y={height - 4} fill="var(--muted-foreground)">
                {shortDay(day)}
              </text>
            </g>
          ))}
          {spans.map(({ injury, loads }, index) => {
            const y = index * ROW + 2
            const start = x(injury.startedOn)
            const end = injury.healedOn ? x(injury.healedOn) : width - RIGHT
            const isStrong = injury.level === 'avoid' && !injury.healedOn
            return (
              <g key={injury.id}>
                <text y={y + 15} fill="var(--foreground)" fontSize={14.5} fontWeight={500}>
                  {injuryName(injury)}
                  <tspan dx={7} fill="var(--muted-foreground)" fontSize={13} fontWeight={400}>
                    {injury.level}
                  </tspan>
                </text>
                <rect
                  x={start}
                  y={y}
                  width={Math.max(6, end - start)}
                  height={20}
                  rx={7}
                  fill="var(--body-hurt)"
                  fillOpacity={injury.healedOn ? 0.22 : isStrong ? 0.85 : 0.42}
                />
                {loads.map((load) => (
                  <circle
                    key={load.workoutId}
                    cx={Math.min(x(load.day) + 5, end - 5)}
                    cy={y + 10}
                    r={3.6}
                    fill={isStrong ? '#ffffff' : 'var(--foreground)'}
                  >
                    <title>{`${shortDay(load.day)}: ${load.names.join(', ')}`}</title>
                  </circle>
                ))}
                <text x={width} y={y + 15} textAnchor="end" fill="var(--muted-foreground)">
                  {injury.healedOn
                    ? `healed ${shortDay(injury.healedOn)}`
                    : `since ${shortDay(injury.startedOn)}`}
                </text>
              </g>
            )
          })}
        </svg>
      )}
    </div>
  )
}
