'use client'

import { useState } from 'react'
import { useSize } from '@/lib/ui/use-size.hook'
import {
  dayOfMonth,
  dayWithWeekday,
  monthName,
  WEEKDAYS,
  type DayKey,
} from '../../domain/health-day.entity'
import {
  loggedOn,
  needsLook,
  netOf,
  paceOf,
  statusOf,
  type Ledger,
} from '../../domain/health-log.entity'
import { inWeeks } from '../../domain/health-range.entity'
import { against, amount, signed } from '../../domain/health-words.entity'

/** A day this far from target is knitted in the full colour. */
const FULL_COLOR_AT = 500

const woolFor = (net: number) => {
  const share = 14 + Math.round(Math.min(Math.abs(net) / FULL_COLOR_AT, 1) * 72)
  return `color-mix(in srgb, var(${net <= 0 ? '--health-under' : '--health-over'}) ${share}%, var(--health-wool))`
}

type Person = { name: string; ledger: Ledger; canAdd: boolean }

type HealthBlanketProps = {
  people: readonly Person[]
  days: readonly DayKey[]
  onPickDay: (day: DayKey) => void
}

type Pointed = { person: Person; day: DayKey; x: number; y: number }

/** Every day a knitted patch, Monday to Sunday: cooler under target, warmer over. */
export const HealthBlanket = ({ people, days, onPickDay }: HealthBlanketProps) => {
  const { ref, size } = useSize<HTMLDivElement>({ width: 900, height: 560 })
  const [pointed, setPointed] = useState<Pointed | null>(null)
  return (
    <div
      ref={ref}
      className="relative min-h-[20rem] flex-1"
      onPointerLeave={() => setPointed(null)}
    >
      {size && (
        <Drawing
          {...{ people, days, onPickDay }}
          width={size.width}
          height={size.height}
          onPoint={setPointed}
        />
      )}
      {pointed && size && <PatchTip {...pointed} width={size.width} />}
    </div>
  )
}

const PatchTip = ({ person, day, x, y, width }: Pointed & { width: number }) => {
  const { kcal, proteinG, burnt, workouts } = loggedOn(person.ledger, day)
  const net = netOf(person.ledger, day)
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute z-10 w-56 -translate-x-1/2 rounded-xl border bg-popover px-3.5 py-2.5 text-sm shadow-lg"
      style={{
        left: Math.min(Math.max(x, 112), width - 112),
        ...(y > 130 ? { top: y - 8, translate: '-50% -100%' } : { top: y + 46 }),
      }}
    >
      <strong className="font-semibold">{dayWithWeekday(day)}</strong>
      <br />
      {amount(kcal)} kcal, {Math.round(proteinG)} g protein
      <br />
      {workouts.length > 0 ? `${workouts.join(', ')}, ${amount(burnt)} kcal burnt` : 'No training'}
      {net !== null && (
        <>
          <br />
          <strong className="font-semibold">{against(net)}</strong>
        </>
      )}
    </div>
  )
}

const GAP = 28
const MONTHS = 52

const Drawing = ({
  people,
  days,
  onPickDay,
  width,
  height,
  onPoint,
}: HealthBlanketProps & {
  width: number
  height: number
  onPoint: (pointed: Pointed | null) => void
}) => {
  const weeks = inWeeks(days)
  const isPair = people.length > 1
  const each = (width - GAP * (people.length - 1)) / people.length
  const totals = isPair ? 58 : 86
  const head = isPair ? 46 : 26
  const row = Math.max(18, Math.min((height - head) / weeks.length, 142))
  const cell = (each - MONTHS - totals) / 7
  const drawn = head + row * weeks.length
  return (
    <svg
      width={width}
      height={Math.max(height, drawn)}
      role="group"
      aria-label="Each day over or under target"
      className="text-sm"
    >
      <pattern id="health-knit" width={10} height={9} patternUnits="userSpaceOnUse">
        <path
          d="M0 1.2L5 6.2L10 1.2"
          fill="none"
          stroke="var(--health-stitch)"
          strokeWidth={2.6}
          strokeLinejoin="round"
        />
      </pattern>
      {people.map((person, index) => (
        <g key={person.name} transform={`translate(${index * (each + GAP)} 0)`}>
          {isPair && (
            <text y={14} fill="var(--foreground)" className="font-semibold">
              {person.name}
            </text>
          )}
          {WEEKDAYS.map((name, weekday) => (
            <text
              key={name}
              x={MONTHS + cell * (weekday + 0.5)}
              y={head - 9}
              textAnchor="middle"
              fill="var(--muted-foreground)"
            >
              {cell < 38 ? name.slice(0, 1) : name}
            </text>
          ))}
          <text x={each} y={head - 9} textAnchor="end" fill="var(--muted-foreground)">
            Week
          </text>
          {weeks.map((week, at) => {
            const y = head + row * at
            const pace = paceOf(person.ledger, week)
            // Room for the average under the total, which is what weeks are compared by.
            const hasRoom = !isPair && row >= 56
            const named = week.find((day) => dayOfMonth(day) === 1) ?? (at === 0 ? week[0] : null)
            return (
              <g key={week[0]}>
                {named && (
                  <text y={y + row / 2 + 5} fill="var(--foreground)" className="font-semibold">
                    {monthName(named)}
                  </text>
                )}
                {week.map((day, weekday) => (
                  <Patch
                    key={day}
                    {...{ person, day, onPickDay, onPoint }}
                    x={MONTHS + cell * weekday}
                    y={y}
                    left={index * (each + GAP)}
                    width={cell}
                    height={row}
                  />
                ))}
                {pace.counted > 0 && (
                  <text
                    x={each}
                    y={y + row / 2 + (hasRoom ? -8 : 6)}
                    textAnchor="end"
                    fill="var(--foreground)"
                    className="text-[17px] font-semibold"
                  >
                    {signed(pace.total)}
                  </text>
                )}
                {pace.counted > 0 && hasRoom && (
                  <g textAnchor="end" fill="var(--muted-foreground)" className="text-[13px]">
                    <text x={each} y={y + row / 2 + 9}>
                      {signed(pace.average)} a day
                    </text>
                    <text x={each} y={y + row / 2 + 25}>
                      {pace.counted} of {pace.of}
                    </text>
                  </g>
                )}
              </g>
            )
          })}
        </g>
      ))}
    </svg>
  )
}

type PatchProps = {
  person: Person
  day: DayKey
  x: number
  y: number
  /** Where this person's blanket starts. */
  left: number
  width: number
  height: number
  onPickDay: (day: DayKey) => void
  onPoint: (pointed: Pointed | null) => void
}

const Patch = ({ person, day, x, y, left, width, height, onPickDay, onPoint }: PatchProps) => {
  const net = netOf(person.ledger, day)
  const status = statusOf(person.ledger, day)
  const isBig = height >= 40 && width >= 62
  const canPick = person.canAdd && status !== 'future'
  const words =
    net !== null
      ? against(net)
      : {
          empty: 'nothing logged',
          skipped: 'only skipped meals, not counted yet',
          low: 'not counted yet',
          'left-out': 'left out',
          today: 'today',
        }[status as string]
  const isAsked = needsLook(person.ledger, day)
  const middle = x + width / 2
  const point = () =>
    onPoint(
      status === 'future' || status === 'before' ? null : { person, day, x: left + middle, y },
    )
  const action = canPick
    ? {
        role: 'button',
        tabIndex: 0,
        onClick: () => onPickDay(day),
        onKeyDown: (event: React.KeyboardEvent) => {
          if (event.key !== 'Enter' && event.key !== ' ') return
          event.preventDefault()
          onPickDay(day)
        },
      }
    : { role: 'img' }
  return (
    <g
      {...action}
      aria-label={[dayWithWeekday(day), words].filter(Boolean).join(', ')}
      onPointerEnter={point}
      onFocus={point}
      onBlur={() => onPoint(null)}
      className={`group outline-none ${canPick ? 'cursor-pointer' : ''}`}
    >
      {net !== null ? (
        <>
          <rect x={x} y={y} width={width} height={height} style={{ fill: woolFor(net) }} />
          <rect x={x} y={y} width={width} height={height} fill="url(#health-knit)" />
          <rect
            x={x + 1}
            y={y + 1}
            width={width - 2}
            height={height - 2}
            fill="none"
            className="group-hover:stroke-foreground group-hover:stroke-2 group-focus-visible:stroke-foreground group-focus-visible:stroke-3"
          />
          <text
            x={isBig ? x + 8 : middle}
            y={isBig ? y + 17 : y + height / 2 + 5}
            textAnchor={isBig ? 'start' : 'middle'}
            fill="var(--health-ink)"
            className="text-[13px] font-semibold"
          >
            {dayOfMonth(day)}
          </text>
          {isBig && (
            <>
              <rect
                x={middle - 27}
                y={y + height / 2 - 3}
                width={54}
                height={21}
                rx={6}
                fill="var(--health-wool)"
                fillOpacity={0.88}
              />
              <text
                x={middle}
                y={y + height / 2 + 13}
                textAnchor="middle"
                fill="var(--health-ink)"
                className="font-semibold"
              >
                {signed(net)}
              </text>
            </>
          )}
        </>
      ) : (
        <>
          <rect
            x={x + 3}
            y={y + 3}
            width={Math.max(0, width - 6)}
            height={Math.max(0, height - 6)}
            rx={7}
            fill="transparent"
            stroke={status === 'today' || isAsked ? 'var(--foreground)' : 'var(--border)'}
            strokeWidth={status === 'today' ? 2 : 1.5}
            strokeDasharray={status === 'today' ? undefined : '4 5'}
            className="group-focus-visible:stroke-ring group-focus-visible:stroke-3"
          />
          <text
            x={isBig ? x + 11 : middle}
            y={isBig ? y + 20 : y + height / 2 + 5}
            textAnchor={isBig ? 'start' : 'middle'}
            fill="var(--muted-foreground)"
            className="text-[13px]"
          >
            {dayOfMonth(day)}
          </text>
          {isBig && (
            <text
              x={middle}
              y={y + height / 2 + 14}
              textAnchor="middle"
              fill="var(--muted-foreground)"
              className="text-[13px]"
            >
              {status === 'today'
                ? 'today'
                : status === 'left-out' || status === 'skipped'
                  ? words?.split(',')[0]
                  : canPick && isAsked
                    ? 'add food'
                    : ''}
            </text>
          )}
        </>
      )}
    </g>
  )
}
