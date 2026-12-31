'use client'

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { useSize } from '@/lib/ui/use-size.hook'
import type { Exercise } from '../../domain/fitness-exercise.entity'
import { isBodyweight } from '../../domain/fitness-exercise.entity'
import { dayMinutes, weigh, type BankLift, type Placement } from '../../domain/fitness-loom.entity'
import { describeSets } from '../../domain/fitness-progression.entity'
import type { RoutineDay, RoutineExercise } from '../../domain/fitness-routine.entity'
import { holdText } from '../../domain/fitness-workout.entity'
import type { FitnessLoom } from '../hooks/use-fitness-loom.hook'
import { THREADS, TONES } from './fitness-hill-shapes'
import { LoomMenu, type OpenMenu } from './fitness-loom-menu.component'

const ROW = 26
const HEADS = { push: 'Push', pull: 'Pull', legs: 'Legs', core: 'Core' } as const

type Slot = {
  day: RoutineDay
  planned: RoutineExercise
  exercise: Exercise
  placement: Placement
  /** Where its row is, and where its thread leaves the bank. */
  y: number
  from: number | null
}

type Drag = {
  slotId: string
  x: number
  y: number
  /** The lift it is held over, or null when letting go would put it back. */
  to: string | null
  /** Held over a lift that day already has. */
  isTaken: boolean
}

const clip = (text: string, letters: number) =>
  text.length > letters ? `${text.slice(0, letters - 1).trimEnd()}…` : text

/** "3 × 6–8", or "3 × 45 s" for a hold. */
const setsText = (planned: RoutineExercise, exercise: Exercise, lastHold: number | null) => {
  if (exercise.measure === 'time') {
    return `${planned.sets} × ${lastHold ? holdText(lastHold) : 'a hold'}`
  }
  const reps =
    planned.repsLow === planned.repsHigh
      ? planned.repsHigh
      : `${planned.repsLow}–${planned.repsHigh}`
  return `${planned.sets} × ${reps}`
}

const weightText = ({ targetKg }: RoutineExercise, exercise: Exercise) =>
  targetKg === null ? '' : `${isBodyweight(exercise) ? '+' : ''}${targetKg} kg`

const changeOf = ({ kind, change }: Placement) =>
  kind === 'new'
    ? 'new'
    : change === null
      ? 'lighter'
      : change === 0
        ? ''
        : `${change > 0 ? '+' : '−'}${Math.abs(change)}`

const curve = (x1: number, y1: number, x2: number, y2: number) => {
  const middle = (x1 + x2) / 2
  return `M${x1} ${y1}C${middle} ${y1} ${middle} ${y2} ${x2} ${y2}`
}

const onPress = (act: () => void) => (event: KeyboardEvent) => {
  if (event.key !== 'Enter' && event.key !== ' ') return
  event.preventDefault()
  act()
}

const KIND_TITLES = {
  up: 'Heavier than last time',
  same: 'Same as last time',
  down: 'Lighter than last time',
  new: 'New to you',
} as const

/**
 * The bank of lifts on the left, the week on the right, and a thread from each lift to its place.
 * Dragging a thread's bank end to another lift swaps it, showing the new weight before letting go.
 * Everything dragging does, a click does too: on a place to swap or remove, on a lift to add it.
 */
export const Loom = ({ loom, showsRest }: { loom: FitnessLoom; showsRest: boolean }) => {
  const { ref, size } = useSize<HTMLDivElement>({ width: 940, height: 700 })
  return (
    <div ref={ref} className="min-h-full">
      {size && <Drawing loom={loom} showsRest={showsRest} width={size.width} view={size.height} />}
    </div>
  )
}

type DrawingProps = { loom: FitnessLoom; showsRest: boolean; width: number; view: number }

const Drawing = ({ loom, showsRest, width, view }: DrawingProps) => {
  const { bank, days, context, exerciseOf } = loom
  const svg = useRef<SVGSVGElement>(null)
  const [drag, setDrag] = useState<Drag | null>(null)
  const [menu, setMenu] = useState<OpenMenu | null>(null)
  const [pointed, setPointed] = useState<{ exerciseId: string; slotId: string | null } | null>(null)

  useEffect(() => {
    if (!drag) return
    const cancel = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') setDrag(null)
    }
    document.addEventListener('keydown', cancel)
    return () => document.removeEventListener('keydown', cancel)
  }, [drag])

  const isNarrow = width < 760
  const bankWidth = isNarrow ? 216 : 300
  const weekWidth = isNarrow ? 288 : 372
  const x1 = bankWidth + 18
  const x2 = width - weekWidth - 14

  // The bank, top to bottom.
  const sections = [
    ...bank.groups.map(({ category, lifts }) => ({ title: HEADS[category], lifts })),
    ...(bank.fresh.length > 0 ? [{ title: 'New to you', lifts: bank.fresh }] : []),
    ...(showsRest && bank.rest.length > 0 ? [{ title: 'The rest', lifts: bank.rest }] : []),
  ]
  const rows = new Map<string, number>()
  const heads: { title: string; y: number }[] = []
  let y = 34
  for (const { title, lifts } of sections) {
    y += 18
    heads.push({ title, y })
    y += 8
    for (const { exercise } of lifts) {
      rows.set(exercise.id, y + ROW / 2)
      y += ROW
    }
  }
  const bankEnd = y

  // The week, top to bottom.
  const slots: Slot[] = []
  const dayHeads: { day: RoutineDay; y: number }[] = []
  const uses = new Map<string, number>()
  y = 34
  for (const day of days) {
    y += 20
    dayHeads.push({ day, y })
    y += 8
    for (const planned of day.exercises) {
      const exercise = exerciseOf(planned.exerciseId)
      if (!exercise) continue
      const used = uses.get(exercise.id) ?? 0
      uses.set(exercise.id, used + 1)
      const row = rows.get(exercise.id)
      slots.push({
        day,
        planned,
        exercise,
        placement: weigh(planned, exercise, context).placement,
        y: y + ROW / 2,
        from: row === undefined ? null : row + used * 5,
      })
      y += ROW + 1
    }
    y += 8
  }
  const height = Math.max(view, bankEnd + 16, y + 8)
  const lifts = sections.flatMap((section) => section.lifts)
  // A menu offers lifts from the folded part of the list too.
  const allLifts = [...bank.groups.flatMap((group) => group.lifts), ...bank.fresh, ...bank.rest]
  const lastHoldOf = (exerciseId: string) =>
    allLifts.find(({ exercise }) => exercise.id === exerciseId)?.lastSets.at(-1)?.durationSeconds ??
    null

  const dragged = drag && slots.find(({ planned }) => planned.id === drag.slotId)
  /** A slot as it shows: with the lift hovered over while it is being dragged. */
  const shownSlot = (slot: Slot): Slot => {
    if (!drag?.to || slot !== dragged || drag.to === slot.exercise.id) return slot
    const planned = loom.tryIn(slot.planned.id, drag.to)
    const exercise = exerciseOf(drag.to)
    if (!planned || !exercise) return slot
    return { ...slot, planned, exercise, placement: weigh(planned, exercise, context).placement }
  }

  const swapOrAsk = (slotId: string, exerciseId: string) => {
    const lift = allLifts.find(({ exercise }) => exercise.id === exerciseId)
    if (lift?.avoid) return setMenu({ kind: 'avoid', slotId, exerciseId })
    loom.swap(slotId, exerciseId)
    setMenu(null)
  }

  const move = (event: PointerEvent) => {
    if (!drag || !dragged) return
    const box = svg.current?.getBoundingClientRect()
    if (!box) return
    const at = { x: event.clientX - box.left, y: event.clientY - box.top }
    const taken = new Set(
      dragged.day.exercises.filter((one) => one.id !== drag.slotId).map((one) => one.exerciseId),
    )
    const near =
      at.x < x1 + 70 ? [...rows].find(([, row]) => Math.abs(row - at.y) <= ROW / 2)?.[0] : undefined
    const isTaken = near !== undefined && taken.has(near)
    setDrag({ ...drag, ...at, to: isTaken ? null : (near ?? null), isTaken })
  }
  const drop = () => {
    if (!drag || !dragged) return
    setDrag(null)
    if (drag.to && drag.to !== dragged.exercise.id) swapOrAsk(drag.slotId, drag.to)
  }

  const isLit = (exerciseId: string) => pointed === null || pointed.exerciseId === exerciseId
  const menuY = menu
    ? menu.kind === 'add'
      ? (rows.get(menu.exerciseId) ?? 0)
      : (slots.find(({ planned }) => planned.id === menu.slotId)?.y ?? 0)
    : 0
  const tip = !drag && !menu && pointed
  const tipSlot = tip && slots.find(({ planned }) => planned.id === tip.slotId)
  const tipLift = tip && !tipSlot && lifts.find(({ exercise }) => exercise.id === tip.exerciseId)

  return (
    <div className="relative">
      <svg
        ref={svg}
        width={width}
        height={height}
        role="group"
        aria-label="Your lifts on the left, the week on the right"
        onPointerMove={move}
        onPointerUp={drop}
        onPointerCancel={() => setDrag(null)}
        onPointerLeave={() => setPointed(null)}
        className={`block text-sm select-none ${drag ? 'cursor-grabbing' : ''}`}
      >
        <text y={17} fill="var(--foreground)" className="text-xl font-light">
          Your bank
        </text>
        <text x={bankWidth} y={17} textAnchor="end" fill="var(--muted-foreground)" fontSize={13}>
          {isNarrow ? '3-rep max' : 'about your 3-rep max'}
        </text>
        <text x={x2 + 18} y={17} fill="var(--foreground)" className="text-xl font-light">
          Next week
        </text>
        <text x={width - 2} y={17} textAnchor="end" fill="var(--muted-foreground)" fontSize={13}>
          {isNarrow ? 'against last time' : 'weight, against last time'}
        </text>
        {heads.map(({ title, y: at }) => (
          <text key={title} y={at} fill="var(--muted-foreground)" className="text-[13px] font-bold">
            {title}
          </text>
        ))}
        {lifts.map((lift) => (
          <BankRow
            key={lift.exercise.id}
            lift={lift}
            y={rows.get(lift.exercise.id) ?? 0}
            width={bankWidth}
            letters={isNarrow ? 19 : 28}
            state={
              drag
                ? drag.to === lift.exercise.id
                  ? 'over'
                  : lift.exercise.muscleGroup === dragged?.exercise.muscleGroup
                    ? 'near'
                    : 'plain'
                : isLit(lift.exercise.id)
                  ? 'plain'
                  : 'faint'
            }
            onOpen={() => setMenu({ kind: 'add', exerciseId: lift.exercise.id })}
            onPoint={() => setPointed({ exerciseId: lift.exercise.id, slotId: null })}
          />
        ))}
        {slots.map((slot) => {
          if (slot.from === null) return null
          const isDragged = slot === dragged
          const shown = shownSlot(slot)
          const isLoose = isDragged && !drag?.to
          const end = isDragged
            ? drag?.to
              ? { x: x1, y: rows.get(drag.to) ?? slot.from }
              : { x: drag?.x ?? x1, y: drag?.y ?? slot.from }
            : { x: x1, y: slot.from }
          const color = isLoose ? 'var(--muted-foreground)' : TONES[shown.exercise.category]
          return (
            <g
              key={slot.planned.id}
              opacity={drag ? (isDragged ? 1 : 0.18) : isLit(slot.exercise.id) ? 1 : 0.15}
            >
              <path
                d={curve(end.x, end.y, x2, slot.y)}
                fill="none"
                stroke={color}
                strokeOpacity={isDragged ? 0.95 : 0.65}
                strokeLinecap="round"
                {...(isLoose ? { strokeWidth: 2 } : THREADS[shown.placement.kind])}
              />
              <g
                data-thread={slot.exercise.name}
                className="cursor-grab touch-none"
                onPointerDown={(event) => {
                  event.preventDefault()
                  svg.current?.setPointerCapture?.(event.pointerId)
                  setMenu(null)
                  setDrag({ slotId: slot.planned.id, ...end, to: slot.exercise.id, isTaken: false })
                }}
              >
                <circle cx={end.x - 3} cy={end.y} r={14} fill="transparent" />
                <circle
                  cx={end.x - 3}
                  cy={end.y}
                  r={6.5}
                  fill="var(--popover)"
                  stroke={color}
                  strokeWidth={3}
                />
              </g>
            </g>
          )
        })}
        {dayHeads.map(({ day, y: at }) => (
          <g key={day.id}>
            <text x={x2 + 18} y={at} fill="var(--foreground)" className="text-[15px] font-bold">
              {clip(day.name, 30)}
            </text>
            <text
              x={width - 2}
              y={at}
              textAnchor="end"
              fill="var(--muted-foreground)"
              fontSize={13}
            >
              {day.exercises.length === 0 ? 'empty' : `about ${dayMinutes(day)} min`}
            </text>
          </g>
        ))}
        {slots.map((slot) => {
          const { planned, exercise, placement } = shownSlot(slot)
          const isLoose = slot === dragged && !drag?.to
          const weight = weightText(planned, exercise)
          const change = changeOf(placement)
          const sets = setsText(planned, exercise, lastHoldOf(exercise.id))
          return (
            <g
              key={slot.planned.id}
              role="button"
              tabIndex={0}
              aria-label={`${exercise.name}, ${slot.day.name}: ${[sets, weight].filter(Boolean).join(', ')}. ${KIND_TITLES[placement.kind]}. Swap or remove`}
              onClick={() => setMenu({ kind: 'slot', slotId: slot.planned.id })}
              onKeyDown={onPress(() => setMenu({ kind: 'slot', slotId: slot.planned.id }))}
              onPointerEnter={() =>
                setPointed({ exerciseId: slot.exercise.id, slotId: slot.planned.id })
              }
              onFocus={() => setPointed({ exerciseId: slot.exercise.id, slotId: slot.planned.id })}
              onBlur={() => setPointed(null)}
              opacity={!drag && !isLit(slot.exercise.id) ? 0.45 : 1}
              className="group cursor-pointer outline-none"
            >
              <rect
                x={x2 + 9}
                y={slot.y - ROW / 2}
                width={weekWidth + 4}
                height={ROW}
                rx={8}
                className={
                  slot === dragged
                    ? 'fill-foreground/8'
                    : 'fill-transparent group-hover:fill-foreground/6 group-focus-visible:stroke-ring group-focus-visible:stroke-2'
                }
              />
              <circle
                cx={x2 + 4}
                cy={slot.y}
                r={4}
                fill={isLoose ? 'var(--muted-foreground)' : TONES[exercise.category]}
              />
              {isLoose ? (
                <text x={x2 + 18} y={slot.y + 5} fill="var(--muted-foreground)">
                  {drag?.isTaken ? 'Already on this day' : 'Drop on a lift'}
                </text>
              ) : (
                <>
                  <text x={x2 + 18} y={slot.y + 5} fill="var(--foreground)" className="font-medium">
                    {clip(exercise.name, isNarrow ? 18 : 27)}
                  </text>
                  <text
                    x={width - 2}
                    y={slot.y + 5}
                    textAnchor="end"
                    fill="var(--muted-foreground)"
                    fontSize={13}
                  >
                    {[sets, weight].filter(Boolean).join(', ')}
                    {change && (
                      <tspan
                        dx={6}
                        fill={weight ? 'var(--foreground)' : 'var(--muted-foreground)'}
                        className={weight ? 'font-bold' : ''}
                      >
                        {change}
                      </tspan>
                    )}
                  </text>
                </>
              )}
            </g>
          )
        })}
      </svg>
      {tipSlot && (
        <Tip x={x2 - 250} y={tipSlot.y} height={height}>
          <strong className="font-semibold">{KIND_TITLES[tipSlot.placement.kind]}</strong>
          <br />
          {tipSlot.placement.why}
        </Tip>
      )}
      {tipLift && (
        <Tip x={x1 + 14} y={rows.get(tipLift.exercise.id) ?? 0} height={height}>
          <strong className="font-semibold">{tipLift.exercise.name}</strong>
          <br />
          {tipLift.lastDay
            ? `Last time, ${tipLift.lastDay}: ${describeSets(tipLift.lastSets, isBodyweight(tipLift.exercise))}`
            : 'Not done yet'}
          {tipLift.avoid && (
            <>
              <br />
              It {tipLift.avoid}, which you marked as avoid.
            </>
          )}
        </Tip>
      )}
      {menu && (
        <LoomMenu
          menu={menu}
          loom={loom}
          lifts={allLifts}
          style={{
            left: menu.kind === 'add' ? x1 + 14 : Math.max(0, x2 - 240),
            top: Math.max(0, Math.min(menuY + 15, height - 330)),
          }}
          onSwap={swapOrAsk}
          onClose={() => setMenu(null)}
        />
      )}
    </div>
  )
}

const Tip = ({
  x,
  y,
  height,
  children,
}: {
  x: number
  y: number
  height: number
  children: React.ReactNode
}) => (
  <div
    aria-hidden
    className="pointer-events-none absolute z-10 w-60 rounded-xl border bg-popover px-3.5 py-2.5 text-sm shadow-lg"
    style={{ left: Math.max(0, x), top: Math.max(0, Math.min(y - 34, height - 110)) }}
  >
    {children}
  </div>
)

type BankRowProps = {
  lift: BankLift
  y: number
  width: number
  letters: number
  /** `over`: a thread is held over it. `near`: same muscle as the thread held. */
  state: 'plain' | 'faint' | 'near' | 'over'
  onOpen: () => void
  onPoint: () => void
}

const BankRow = ({ lift, y, width, letters, state, onOpen, onPoint }: BankRowProps) => {
  const { exercise, threeRepKg, avoid } = lift
  const color = TONES[exercise.category]
  const isDone = lift.lastDay !== null
  return (
    <g
      role="button"
      tabIndex={0}
      aria-label={`${exercise.name}${avoid ? `, ${avoid}` : ''}. Add it to a day`}
      onClick={onOpen}
      onKeyDown={onPress(onOpen)}
      onPointerEnter={onPoint}
      onFocus={onPoint}
      opacity={state === 'faint' ? 0.45 : avoid && state === 'plain' ? 0.55 : 1}
      className="group cursor-pointer outline-none"
    >
      <rect
        x={-6}
        y={y - ROW / 2}
        width={width + 12}
        height={ROW}
        rx={8}
        className={
          state === 'over'
            ? 'fill-foreground/14'
            : state === 'near'
              ? 'fill-foreground/6'
              : 'fill-transparent group-hover:fill-foreground/6 group-focus-visible:stroke-ring group-focus-visible:stroke-2'
        }
      />
      <circle cx={5} cy={y} r={4} fill={isDone ? color : 'none'} stroke={color} strokeWidth={2} />
      <text x={17} y={y + 5} fill="var(--foreground)" className="font-medium">
        {clip(exercise.name, letters)}
      </text>
      <text x={width} y={y + 5} textAnchor="end" fill="var(--muted-foreground)" fontSize={13}>
        {avoid ? clip(avoid, letters === 28 ? 18 : 9) : threeRepKg ? `${threeRepKg} kg` : '–'}
      </text>
    </g>
  )
}
