'use client'

import { useSize } from '@/lib/ui/use-size.hook'
import { dayOfMonth, WEEKDAYS, weekdayOf, type DayKey } from '../../domain/health-day.entity'
import {
  leftToday,
  loggedOn,
  statusOf,
  type Ledger,
  type RunningDay,
} from '../../domain/health-log.entity'
import { against, amount, underOrOver } from '../../domain/health-words.entity'
import { curveThrough, groundUnder, spreadLabels, type Point } from './health-chart-paths'

export type RidgeLine = {
  id: 'before' | 'lifetime' | 'other'
  label: string
  /** The running total at the end of each day. */
  totals: readonly number[]
}

type HealthRidgeProps = {
  ledger: Ledger
  week: readonly DayKey[]
  /** The finished days of the week. */
  finished: readonly RunningDay[]
  /** Totals for the days left, for this week only. */
  projected: readonly number[]
  projectedLabel: string
  lines: readonly RidgeLine[]
  onPickDay: (day: DayKey) => void
}

/** Room at the right for the lines' names, and at the bottom for each day's numbers. */
const RIGHT = 132
const BOTTOM = 100

const LINE_COLOR: Record<RidgeLine['id'], string> = {
  before: 'var(--health-before)',
  lifetime: 'var(--foreground)',
  other: 'var(--health-other)',
}

/**
 * The week as a ridge: a running total against target, down when under. Finished days are solid,
 * the rest of the week is dotted. Days that aren't counted keep the line level and say so.
 */
export const HealthRidge = ({
  ledger,
  week,
  finished,
  projected,
  projectedLabel,
  lines,
  onPickDay,
}: HealthRidgeProps) => {
  const { ref, size } = useSize<HTMLDivElement>({ width: 1100, height: 460 })
  return (
    <div ref={ref} className="relative min-h-[22rem] flex-1">
      {size && (
        <Drawing
          {...{ ledger, week, finished, projected, projectedLabel, lines, onPickDay }}
          width={size.width}
          height={size.height}
        />
      )}
    </div>
  )
}

const Drawing = ({
  ledger,
  week,
  finished,
  projected,
  projectedLabel,
  lines,
  onPickDay,
  width,
  height,
}: HealthRidgeProps & { width: number; height: number }) => {
  const right = width - RIGHT
  const column = right / 7
  const values = [
    0,
    ...finished.map(({ total }) => total),
    ...projected,
    ...lines.flatMap(({ totals }) => totals),
  ]
  const low = Math.min(-500, ...values)
  const high = Math.max(60, ...values)
  const top = 26
  const y = (value: number) => top + ((high - value) * (height - BOTTOM - 34 - top)) / (high - low)
  const pointsOf = (totals: readonly number[]): Point[] => [
    [0, y(0)],
    ...totals.map((total, index): Point => [column * (index + 1), y(total)]),
  ]
  const mine = pointsOf(finished.map(({ total }) => total))
  const ahead = [
    ...mine.slice(-1),
    ...projected.map((total, index): Point => [column * (finished.length + index + 1), y(total)]),
  ]
  const ground = [...mine, ...ahead.slice(1)]
  const before = lines.find(({ id }) => id === 'before')
  const beforePoints = before ? pointsOf(before.totals) : []
  const todayAt = week.indexOf(ledger.today)
  const end = projected.at(-1) ?? finished.at(-1)?.total ?? 0
  const labels = spreadLabels(
    [
      { label: 'On target', value: '', color: null, y: y(0) + 4 },
      ...lines.flatMap(({ id, label, totals }) => {
        const last = totals.at(-1)
        return last === undefined
          ? []
          : [{ label, value: against(last), color: LINE_COLOR[id], y: y(last) }]
      }),
      { label: projectedLabel, value: against(end), color: 'var(--health-me)', y: y(end) },
    ],
    38,
    height - BOTTOM + 20,
  )
  const tip = mine.at(-1)

  return (
    <svg
      width={width}
      height={height}
      role="group"
      aria-label={`Running total against target: ${against(finished.at(-1)?.total ?? 0)}`}
      className="absolute inset-0 text-sm"
    >
      <clipPath id="health-ridge-ground">
        <rect width={right} height={height} rx={22} />
      </clipPath>
      <g clipPath="url(#health-ridge-ground)">
        {before && (
          <path
            d={groundUnder(curveThrough(beforePoints), beforePoints, height)}
            fill="var(--health-hill-before)"
          />
        )}
        <path d={groundUnder(curveThrough(ground), ground, height)} fill="var(--health-hill)" />
        {todayAt >= 0 && (
          <rect
            x={column * todayAt}
            width={column}
            height={height}
            fill="var(--foreground)"
            fillOpacity={0.07}
          />
        )}
      </g>
      <line
        x2={right}
        y1={y(0)}
        y2={y(0)}
        stroke="var(--foreground)"
        strokeWidth={1.5}
        strokeDasharray="2 6"
        strokeLinecap="round"
      />
      {lines.map(({ id, totals }) => (
        <path
          key={id}
          d={totals.length > 0 ? curveThrough(pointsOf(totals)) : ''}
          fill="none"
          stroke={LINE_COLOR[id]}
          strokeWidth={id === 'other' ? 3.5 : 2.5}
          strokeDasharray={id === 'lifetime' ? '1 7' : undefined}
          strokeLinecap="round"
        />
      ))}
      {projected.length > 0 && (
        <path
          d={curveThrough(ahead)}
          fill="none"
          stroke="var(--health-me)"
          strokeWidth={3.5}
          strokeDasharray="3 8"
          strokeLinecap="round"
        />
      )}
      {finished.length > 0 && (
        <path
          d={curveThrough(mine)}
          fill="none"
          stroke="var(--health-me)"
          strokeWidth={4.5}
          strokeLinecap="round"
        />
      )}
      {tip && finished.length > 0 && projected.length > 0 && (
        <path
          d={`M${tip[0]} ${tip[1] - 7}v-38l24 9.5l-24 9.5`}
          fill="var(--health-me)"
          stroke="var(--health-me)"
          strokeWidth={2.5}
          strokeLinejoin="round"
        />
      )}
      {finished.map(({ day, net, total }, index) => {
        const x = column * (index + 1)
        const isLast = index === 6
        return (
          <g key={day}>
            <circle
              cx={x}
              cy={y(total)}
              r={6.5}
              fill={net === null ? 'var(--popover)' : 'var(--health-me)'}
              stroke={net === null ? 'var(--health-me)' : 'var(--popover)'}
              strokeWidth={2.5}
            />
            <text
              x={x - (isLast ? 12 : 0)}
              y={y(total) + 26}
              textAnchor={isLast ? 'end' : 'middle'}
              fill={net === null ? 'var(--muted-foreground)' : 'var(--foreground)'}
              className={net === null ? '' : 'font-semibold'}
            >
              {net === null
                ? statusOf(ledger, day) === 'left-out'
                  ? 'left out'
                  : 'not counted'
                : `${amount(total)}${total > 0 ? ' over' : ''}`}
            </text>
          </g>
        )
      })}
      {labels.map((label) => (
        <g key={label.label}>
          {label.color && <circle cx={right + 16} cy={label.y - 4} r={4.5} fill={label.color} />}
          <text x={right + (label.color ? 27 : 12)} y={label.y} fill="var(--muted-foreground)">
            {label.label}
          </text>
          <text x={right + 27} y={label.y + 17} fill="var(--foreground)" className="font-semibold">
            {label.value}
          </text>
        </g>
      ))}
      {week.map((day, index) => (
        <DayColumn
          key={day}
          {...{ ledger, day, onPickDay }}
          x={column * index}
          y={height - BOTTOM}
          width={column}
        />
      ))}
    </svg>
  )
}

type DayColumnProps = {
  ledger: Ledger
  day: DayKey
  x: number
  y: number
  width: number
  onPickDay: (day: DayKey) => void
}

/** A day's food, protein and training under the ridge. A day up to today opens to add food. */
const DayColumn = ({ ledger, day, x, y, width, onPickDay }: DayColumnProps) => {
  const status = statusOf(ledger, day)
  const { kcal, proteinG, foods, skipped, burnt, workouts } = loggedOn(ledger, day)
  const isToday = status === 'today'
  const name = isToday ? 'Today' : WEEKDAYS[weekdayOf(day)]
  const middle = x + width / 2
  const training = workouts.length > 1 ? `${workouts.length} workouts` : workouts[0]
  const canAdd = status !== 'future'
  const fits = Math.max(6, Math.floor((width - 40) / 7))
  const shown = training && training.length > fits ? `${training.slice(0, fits - 1)}…` : training
  return (
    <g
      {...(canAdd && {
        role: 'button',
        tabIndex: 0,
        'aria-label': `${name} ${dayOfMonth(day)}: ${foods > 0 ? `${amount(kcal)} kcal, ${Math.round(proteinG)} g protein` : status === 'skipped' ? 'only skipped meals' : 'nothing logged'}. Add food`,
        onClick: () => onPickDay(day),
        onKeyDown: (event) => {
          if (event.key !== 'Enter' && event.key !== ' ') return
          event.preventDefault()
          onPickDay(day)
        },
        className: 'group cursor-pointer outline-none',
      })}
    >
      <rect
        x={x + 4}
        y={y + 2}
        width={width - 8}
        height={BOTTOM - 8}
        rx={14}
        className="fill-transparent group-hover:fill-foreground/6 group-focus-visible:stroke-ring group-focus-visible:stroke-2"
      />
      <text x={middle} y={y + 22} textAnchor="middle" fill="var(--muted-foreground)">
        {name}{' '}
        <tspan fill="var(--foreground)" className="font-bold">
          {dayOfMonth(day)}
        </tspan>
      </text>
      {foods > 0 || status === 'counted' ? (
        <text x={middle} y={y + 47} textAnchor="middle" fill="var(--foreground)">
          <tspan className="text-base font-medium">{amount(kcal)}</tspan>
          <tspan dx={6} fill="var(--muted-foreground)">
            {Math.round(proteinG)} g
          </tspan>
        </text>
      ) : (
        <text x={middle} y={y + 47} textAnchor="middle" fill="var(--muted-foreground)">
          {status === 'future'
            ? '–'
            : status === 'before'
              ? ''
              : skipped.length > 0
                ? 'Skipped'
                : 'Nothing logged'}
        </text>
      )}
      {shown && (
        <text x={middle} y={y + 67} textAnchor="middle" fill="var(--muted-foreground)">
          {shown} {amount(burnt)}
        </text>
      )}
      {isToday && (
        <text
          x={middle}
          y={y + 86}
          textAnchor="middle"
          fill="var(--foreground)"
          className="font-semibold"
        >
          {amount(leftToday(ledger))} {underOrOver(-leftToday(ledger)) === 'over' ? 'over' : 'left'}
        </text>
      )}
    </g>
  )
}
