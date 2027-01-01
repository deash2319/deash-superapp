'use client'

import { useState } from 'react'
import { dayWithWeekday, shortDay, weekLabel } from '../../domain/fitness-day.entity'
import {
  changeText,
  topText,
  type CardioHill,
  type HillSession,
  type HillWeek,
  type LiftHill,
} from '../../domain/fitness-hills.entity'
import { cardioHill, liftHill, THREADS, threadFor, TONES } from './fitness-hill-shapes'

/** Room at the left for each week's name, the widest being "26 May – 1 June", and the picked box. */
const LABELS = 160
/** Cardio is as wide as this many sets, and the gap between workouts as this many. */
const CARDIO_SETS = 3.6
const GAP_SETS = 1.5

/** Keeps a label readable over hills and threads. */
export const HALO = {
  paintOrder: 'stroke',
  stroke: 'var(--popover)',
  strokeWidth: 5,
  strokeLinejoin: 'round',
} as const

type Hill = LiftHill | CardioHill
const widthInSets = (hill: Hill) => (hill.kind === 'cardio' ? CARDIO_SETS : hill.peaks.length)

export type PlacedHill = {
  hill: Hill
  session: HillSession
  row: number
  x: number
  width: number
  ground: number
  top: number
  path: string
}
type PlacedLift = PlacedHill & { hill: LiftHill }

const isLift = (placed: PlacedHill): placed is PlacedLift => placed.hill.kind === 'lift'

/** Where every hill stands: a row for each week, and a set as wide everywhere. */
const layOut = (weeks: readonly HillWeek[], width: number, view: number) => {
  const setsAcross = weeks.map(({ sessions }) => {
    const hills = sessions.flatMap((session) => session.hills)
    const gaps = GAP_SETS * Math.max(0, sessions.length - 1)
    return hills.reduce((sum, hill) => sum + widthInSets(hill), gaps)
  })
  const perSet = (width - LABELS - 8) / Math.max(30, ...setsAcross)
  const tall = Math.min(112, ((view - 40) / 3) * 0.5)
  const step = Math.max(tall + 60, (view - tall - 46) / 2)
  const rows = weeks.map((week, index) => ({ week, ground: Math.round(tall + 20 + step * index) }))
  const hills: PlacedHill[] = []
  const days: { session: HillSession; x: number; width: number; ground: number }[] = []
  rows.forEach(({ week, ground }, row) => {
    let x = LABELS
    for (const session of week.sessions) {
      const start = x
      for (const hill of session.hills) {
        const place = { x, ground, width: widthInSets(hill) * perSet, height: tall }
        const shape = hill.kind === 'lift' ? liftHill(hill, place) : cardioHill(hill, place)
        hills.push({ hill, session, row, ...place, ...shape })
        x += place.width
      }
      days.push({ session, x: start, width: x - start, ground })
      x += GAP_SETS * perSet
    }
  })
  return { rows, hills, days, tall, height: Math.max(view, tall + 46 + step * (weeks.length - 1)) }
}

const countSets = (week: HillWeek) =>
  week.sessions
    .flatMap((session) => session.hills)
    .reduce((sum, hill) => sum + (hill.kind === 'lift' ? hill.peaks.length : 0), 0)

type HillsChartProps = {
  weeks: readonly HillWeek[]
  width: number
  /** The height that shows without scrolling, about three weeks. */
  view: number
  pickedId: string | null
  onPick: (workoutId: string) => void
}

/**
 * Weeks of training, oldest on top. Threads follow a lift to the next time it was done: thick when
 * it got heavier, dashed when lighter; cardio has none. Pointing at a hill lights its lift.
 */
export const HillsChart = ({ weeks, width, view, pickedId, onPick }: HillsChartProps) => {
  const [pointed, setPointed] = useState<PlacedHill | null>(null)
  const { rows, hills, days, tall, height } = layOut(weeks, width, view)
  const threads = [
    ...Map.groupBy(hills.filter(isLift), ({ hill }) => hill.exerciseId).values(),
  ].flatMap((same) => same.slice(1).map((to, index) => ({ from: same[index] ?? to, to })))
  const lit = pointed && isLift(pointed) ? pointed.hill.exerciseId : null
  const opacityOf = (hill: Hill) =>
    lit === null || (hill.kind === 'lift' && hill.exerciseId === lit) ? 1 : 0.2

  return (
    <div className="relative" onPointerLeave={() => setPointed(null)}>
      <svg
        width={width}
        height={height}
        role="group"
        aria-label="Your training week by week, in the order you logged it"
        className="block text-[13px]"
      >
        {days.map(({ session, x, width: wide, ground }) => {
          const isPicked = session.workoutId === pickedId
          const day = dayWithWeekday(session.day)
          return (
            <g key={session.workoutId}>
              {isPicked && (
                <rect
                  x={x - 5}
                  y={ground - tall - 10}
                  width={wide + 10}
                  height={tall + 34}
                  rx={12}
                  fill="var(--foreground)"
                  fillOpacity={0.09}
                />
              )}
              <text
                x={x + wide / 2}
                y={ground + 17}
                textAnchor="middle"
                fill={isPicked ? 'var(--foreground)' : 'var(--muted-foreground)'}
                className={isPicked ? 'font-semibold' : ''}
              >
                {wide < 44
                  ? `${day.slice(0, 1)} ${day.split(' ')[1]}`
                  : day.split(' ').slice(0, 2).join(' ')}
              </text>
            </g>
          )
        })}
        {threads.map(({ from, to }) => (
          <Thread key={to.hill.id} from={from} to={to} opacity={opacityOf(to.hill)} />
        ))}
        {rows.map(({ week, ground }) => (
          <g key={week.monday}>
            <line x1={LABELS} x2={width} y1={ground} y2={ground} stroke="var(--border)" />
            <text y={ground - tall + 18} fill="var(--foreground)" className="text-xl font-light">
              {weekLabel(week.monday)}
            </text>
            <text y={ground - tall + 37} fill="var(--muted-foreground)">
              {week.sessions.length} {week.sessions.length === 1 ? 'workout' : 'workouts'}
            </text>
            <text y={ground - tall + 54} fill="var(--muted-foreground)">
              {countSets(week)} sets
            </text>
          </g>
        ))}
        {hills.map((placed) => (
          <HillButton
            key={placed.hill.id}
            placed={placed}
            tall={tall}
            opacity={opacityOf(placed.hill)}
            onPick={() => onPick(placed.session.workoutId)}
            onPoint={setPointed}
          />
        ))}
      </svg>
      {pointed && <HillTip {...pointed} chartWidth={width} />}
    </div>
  )
}

const Thread = ({ from, to, opacity }: { from: PlacedLift; to: PlacedLift; opacity: number }) => {
  const x1 = from.x + from.width / 2
  const x2 = to.x + to.width / 2
  const isSameWeek = from.row === to.row
  // Within a week it arches over the hills between; else it drops from under one week to the next.
  const start = isSameWeek ? from.top - 4 : from.ground + 22
  const end = to.top - 2
  const arch = Math.min(start, end) - 30
  const middle = (start + end) / 2
  const path = isSameWeek
    ? `M${x1} ${start}C${x1} ${arch} ${x2} ${arch} ${x2} ${end}`
    : `M${x1} ${start}C${x1} ${middle} ${x2} ${middle} ${x2} ${end}`
  const skipsWeek = to.row - from.row > 1
  return (
    <path
      d={path}
      fill="none"
      stroke={TONES[to.hill.tone]}
      strokeLinecap="round"
      {...THREADS[threadFor(to.hill.before?.change ?? 0)]}
      strokeOpacity={skipsWeek ? 0.4 : 0.7}
      opacity={opacity}
    />
  )
}

type HillButtonProps = {
  placed: PlacedHill
  tall: number
  opacity: number
  onPick: () => void
  onPoint: (placed: PlacedHill) => void
}

const HillButton = ({ placed, tall, opacity, onPick, onPoint }: HillButtonProps) => {
  const { hill, session, x, width, ground, top, path } = placed
  const isNew = hill.kind === 'lift' && hill.before === null
  const color = hill.kind === 'lift' ? TONES[hill.tone] : 'var(--lift-cardio)'
  const label =
    hill.kind === 'lift' && width > 21
      ? isNew
        ? 'new'
        : hill.before?.change
          ? changeText(hill.before, hill.unit).replace(/ .*/, '')
          : ''
      : ''
  return (
    <g
      role="button"
      tabIndex={0}
      aria-label={`${hill.name}, ${dayWithWeekday(session.day)}`}
      onClick={onPick}
      onKeyDown={(event) => {
        if (event.key !== 'Enter' && event.key !== ' ') return
        event.preventDefault()
        onPick()
      }}
      onPointerEnter={() => onPoint(placed)}
      onFocus={() => onPoint(placed)}
      opacity={opacity}
      className="group cursor-pointer outline-none"
    >
      <path
        d={path}
        fill={color}
        fillOpacity={isNew ? 0.18 : 0.85}
        stroke={color}
        strokeWidth={isNew ? 1.8 : 0.8}
        strokeDasharray={isNew ? '4 3' : undefined}
        strokeLinejoin="round"
      />
      {label && (
        <text
          x={x + width / 2}
          y={top - 8}
          textAnchor="middle"
          fill="var(--foreground)"
          className="font-semibold"
          {...HALO}
        >
          {label}
        </text>
      )}
      <rect
        x={x}
        y={ground - tall}
        width={width}
        height={tall + 22}
        rx={6}
        fill="transparent"
        className="group-focus-visible:stroke-ring group-focus-visible:stroke-2"
      />
    </g>
  )
}

/** What a hill was, beside it: the sets, and what changed since the last time. */
export const HillTip = ({
  hill,
  session,
  x,
  width,
  top,
  ground,
  chartWidth,
}: PlacedHill & { chartWidth: number }) => (
  <div
    aria-hidden
    className="pointer-events-none absolute z-10 w-60 rounded-xl border bg-popover px-3.5 py-2.5 text-sm shadow-lg"
    style={{
      left: Math.min(Math.max(0, x + width / 2 - 120), chartWidth - 244),
      ...(top > 130 ? { top: top - 28, translate: '0 -100%' } : { top: ground + 26 }),
    }}
  >
    <strong className="font-semibold">{hill.name}</strong>
    <br />
    {dayWithWeekday(session.day)}
    <br />
    {hill.kind === 'cardio' ? `${hill.minutes} min` : hill.sets}
    {hill.kind === 'lift' && (
      <span className="block text-muted-foreground">
        {hill.before === null
          ? 'First time'
          : `${hill.before.change === 0 ? 'Same as' : `${changeText(hill.before, hill.unit)} since`} ${shortDay(hill.before.day)}`}
      </span>
    )}
  </div>
)

type OneLiftProps = {
  sessions: readonly HillSession[]
  exerciseId: string
  /** YYYY-MM-DD */
  from: string
  to: string
  width: number
  height: number
  pickedId: string | null
  onPick: (workoutId: string) => void
}

const DAY_MS = 86_400_000

/** One lift on its own: its hills side by side by date, and a thread over their tops. */
export const OneLiftChart = ({
  sessions,
  exerciseId,
  from,
  to,
  width,
  height,
  pickedId,
  onPick,
}: OneLiftProps) => {
  const [pointed, setPointed] = useState<PlacedHill | null>(null)
  const done = sessions.flatMap((session) =>
    session.hills.flatMap((hill) =>
      hill.kind === 'lift' && hill.exerciseId === exerciseId ? [{ session, hill }] : [],
    ),
  )
  const start = Date.parse(done[0] && done[0].session.day > from ? done[0].session.day : from)
  const span = Math.max(1, (Date.parse(to) - start) / DAY_MS)
  const wide = Math.max(14, Math.min(92, ((width - 40) / (span / 7 + 1)) * 0.8))
  const ground = height - 58
  const placed = done.map(({ session, hill }): PlacedLift => {
    const at = (Date.parse(session.day) - start) / DAY_MS
    const x = 4 + (at / span) * (width - wide - 8)
    const place = { x, ground, width: wide, height: height - 168 }
    return { hill, session, row: 0, ...place, ...liftHill(hill, place) }
  })
  const best = Math.max(...done.map(({ hill }) => hill.top))
  return (
    <div className="relative" onPointerLeave={() => setPointed(null)}>
      <svg
        width={width}
        height={height}
        role="group"
        aria-label={`${done[0]?.hill.name ?? 'This lift'} over the chosen dates`}
        className="block text-[13px]"
      >
        <line x2={width} y1={ground} y2={ground} stroke="var(--border)" />
        {placed.slice(1).map((one, index) => {
          const before = placed[index] ?? one
          const x1 = before.x + wide / 2
          const x2 = one.x + wide / 2
          const middle = (x1 + x2) / 2
          return (
            <path
              key={one.hill.id}
              d={`M${x1} ${before.top - 34}C${middle} ${before.top - 34} ${middle} ${one.top - 34} ${x2} ${one.top - 34}`}
              fill="none"
              stroke={TONES[one.hill.tone]}
              strokeOpacity={0.8}
              strokeLinecap="round"
              {...THREADS[threadFor(one.hill.top - before.hill.top)]}
            />
          )
        })}
        {placed.map((one, index) => {
          const { hill, session, x, top } = one
          const middle = x + wide / 2
          const month = shortDay(session.day).split(' ')
          const isNewMonth =
            index === 0 || shortDay(placed[index - 1]?.session.day ?? '').split(' ')[1] !== month[1]
          return (
            <g key={hill.id}>
              {session.workoutId === pickedId && (
                <rect
                  x={x - 5}
                  y={top - 74}
                  width={wide + 10}
                  height={ground - top + 100}
                  rx={12}
                  fill="var(--foreground)"
                  fillOpacity={0.09}
                />
              )}
              <HillButton
                placed={one}
                tall={ground - top + 20}
                opacity={1}
                onPick={() => onPick(session.workoutId)}
                onPoint={setPointed}
              />
              <circle cx={middle} cy={top - 34} r={4.5} fill={TONES[hill.tone]} />
              <text
                x={middle}
                y={top - 46}
                textAnchor="middle"
                fill="var(--foreground)"
                className={hill.top === best ? 'text-base font-bold' : 'text-base font-medium'}
                {...HALO}
              >
                {wide < 40 ? hill.top : topText(hill)}
              </text>
              <text
                x={middle}
                y={ground + 19}
                textAnchor="middle"
                fill="var(--foreground)"
                className="font-semibold"
              >
                {month[0]}
              </text>
              {isNewMonth && (
                <text x={middle} y={ground + 37} textAnchor="middle" fill="var(--muted-foreground)">
                  {month[1]}
                </text>
              )}
            </g>
          )
        })}
      </svg>
      {pointed && <HillTip {...pointed} chartWidth={width} />}
    </div>
  )
}
