'use client'

import { useEffect, useRef, type CSSProperties } from 'react'
import { dayMinutes, type BankLift } from '../../domain/fitness-loom.entity'
import type { FitnessLoom } from '../hooks/use-fitness-loom.hook'

/** What a click on the loom opened. */
export type OpenMenu =
  | { kind: 'slot'; slotId: string }
  | { kind: 'add'; exerciseId: string }
  /** Checking first: the lift loads an area marked as avoid. */
  | { kind: 'avoid'; slotId: string; exerciseId: string }

type LoomMenuProps = {
  menu: OpenMenu
  loom: FitnessLoom
  lifts: readonly BankLift[]
  style: CSSProperties
  onSwap: (slotId: string, exerciseId: string) => void
  onClose: () => void
}

const ITEM =
  'flex w-full items-baseline justify-between gap-3 rounded-lg px-2.5 py-1.5 text-left text-sm outline-none enabled:hover:bg-muted focus-visible:bg-muted disabled:opacity-50'

/** Everything a drag can do, by click or keyboard: swap, remove, or add to a day. */
export const LoomMenu = ({ menu, loom, lifts, style, onSwap, onClose }: LoomMenuProps) => {
  const box = useRef<HTMLDivElement>(null)
  const key = JSON.stringify(menu)
  useEffect(() => {
    box.current?.querySelector<HTMLElement>('button:not(:disabled)')?.focus()
    // Opened low in the week, it can start below the fold.
    box.current?.scrollIntoView?.({ block: 'nearest' })
  }, [key])
  useEffect(() => {
    const closeOutside = (event: globalThis.PointerEvent) => {
      if (!box.current?.contains(event.target as Node)) onClose()
    }
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('pointerdown', closeOutside)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('pointerdown', closeOutside)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [onClose])

  const slotId = menu.kind === 'add' ? null : menu.slotId
  const day = loom.days.find(({ exercises }) => exercises.some((one) => one.id === slotId))
  const planned = day?.exercises.find((one) => one.id === slotId)
  const current = planned && loom.exerciseOf(planned.exerciseId)
  const lift =
    menu.kind === 'slot' ? null : lifts.find((one) => one.exercise.id === menu.exerciseId)
  const inDay = new Set(day?.exercises.map((one) => one.exerciseId))
  const same = lifts.filter(
    ({ exercise }) => exercise.muscleGroup === current?.muscleGroup && exercise.id !== current?.id,
  )
  const title =
    menu.kind === 'add'
      ? `Add ${lift?.exercise.name ?? 'a lift'}`
      : menu.kind === 'avoid'
        ? 'Check first'
        : `Change ${current?.name ?? 'this lift'}`

  return (
    <div
      ref={box}
      role="dialog"
      aria-label={title}
      style={style}
      className="absolute z-20 flex max-h-80 w-72 flex-col overflow-y-auto rounded-2xl border bg-popover p-2 text-popover-foreground shadow-xl"
    >
      {menu.kind === 'avoid' && lift && current && (
        <>
          <p className="px-2.5 py-1.5 text-sm">
            {lift.exercise.name} {lift.avoid}, which you marked as avoid.
          </p>
          <button
            type="button"
            className={ITEM}
            onClick={() => {
              loom.swap(menu.slotId, menu.exerciseId)
              onClose()
            }}
          >
            <strong className="font-semibold">Use it anyway, start light</strong>
          </button>
          <button type="button" className={ITEM} onClick={onClose}>
            Keep {current.name.toLowerCase()}
          </button>
        </>
      )}
      {menu.kind === 'add' && lift && (
        <>
          <p className="px-2.5 py-1.5 text-sm text-muted-foreground">
            Add {lift.exercise.name.toLowerCase()} to
          </p>
          {loom.days.map((one) => {
            const isThere = one.exercises.some(({ exerciseId }) => exerciseId === menu.exerciseId)
            return (
              <button
                key={one.id}
                type="button"
                disabled={isThere}
                className={ITEM}
                onClick={() => {
                  loom.add(one.id, menu.exerciseId)
                  onClose()
                }}
              >
                {one.name}
                <span className="text-[13px] text-muted-foreground">
                  {isThere ? 'already there' : `about ${dayMinutes(one)} min`}
                </span>
              </button>
            )
          })}
          {loom.days.length === 0 && (
            <p className="px-2.5 py-1.5 text-sm">Ask the coach for a week first.</p>
          )}
          {lift.avoid && (
            <p className="px-2.5 py-1.5 text-[13px] text-muted-foreground">
              It {lift.avoid}, which you marked as avoid.
            </p>
          )}
        </>
      )}
      {menu.kind === 'slot' && planned && current && (
        <>
          <button
            type="button"
            className={ITEM}
            onClick={() => {
              loom.remove(planned.id)
              onClose()
            }}
          >
            Remove from {day?.name}
          </button>
          <p className="border-t px-2.5 pt-2 pb-1 text-sm text-muted-foreground">
            {same.length > 0
              ? `Or swap ${current.name.toLowerCase()} for`
              : 'Nothing else here works the same muscle.'}
          </p>
          {same.map(({ exercise, threeRepKg, avoid, lastDay }) => (
            <button
              key={exercise.id}
              type="button"
              disabled={inDay.has(exercise.id)}
              className={ITEM}
              onClick={() => onSwap(planned.id, exercise.id)}
            >
              {exercise.name}
              <span className="shrink-0 text-[13px] text-muted-foreground">
                {inDay.has(exercise.id)
                  ? 'already that day'
                  : (avoid ?? (threeRepKg ? `${threeRepKg} kg` : lastDay ? '' : 'new'))}
              </span>
            </button>
          ))}
        </>
      )}
    </div>
  )
}
