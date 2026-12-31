'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import { BodyMap, FEELING_PAINT, FeelingSwatch, type BodyPaint } from '@/lib/body/body-map'
import {
  BODY_FEELING_LABELS,
  BODY_FEELINGS,
  BODY_PART_LABELS,
  feelingOf,
  isJoint,
  type BodyPart,
  type BodySide,
  type MarkSide,
} from '@/lib/body/body-marks'
import type { BodyCheck } from '@/lib/body/use-body-check.hook'
import { Card } from '@/lib/ui/card'
import type { Muscle } from '../../domain/fitness.constants'
import { shortDay } from '../../domain/fitness-day.entity'
import { injuryName } from '../../domain/fitness-injury.entity'
import { isMuscle } from '../../domain/fitness-muscle.entity'
import type { MuscleWork, SorenessGuess } from '../../domain/fitness-muscle-work.entity'
import type { BodyFeels } from '../hooks/use-fitness-body-feels.hook'
import { Segments } from './fitness-segments.component'

type Spot = { part: BodyPart; side: BodySide }

const GUESS_LABELS: Record<SorenessGuess, string> = {
  likely: 'Likely sore',
  maybe: 'Maybe a little',
  normal: 'Trained, normal by now',
}
const GUESS_OPACITY: Record<SorenessGuess, number> = { likely: 1, maybe: 0.62, normal: 0.3 }
const SIDES = [
  ['right', 'Right'],
  ['both', 'Both'],
  ['left', 'Left'],
] as const
const LIT: BodyPaint = { stroke: 'var(--foreground)', strokeWidth: 5, strokeDasharray: undefined }

type FiguresProps = {
  title: string
  about: string
  children: ReactNode
  legend: ReactNode
}

const Figures = ({ title, about, children, legend }: FiguresProps) => (
  <Card
    isDense
    as="section"
    aria-label={title}
    className="flex min-h-0 flex-col gap-2 px-4.5 pt-4 pb-3.5"
  >
    <div>
      <h2 className="text-xl font-light">{title}</h2>
      <p className="text-sm text-muted-foreground">{about}</p>
    </div>
    {children}
    <ul className="flex flex-wrap gap-x-3.5 gap-y-1 text-sm">{legend}</ul>
  </Card>
)

/** Where a panel about a part goes: beside it, inside the card that holds the figures. */
const besidePart = (box: HTMLElement | null, { part, side }: Spot, width: number, room: number) => {
  const shape = box?.querySelector(`[data-part="${part}"][data-side="${side}"]`)
  if (!box || !shape) return { left: 0, top: 0 }
  const frame = box.getBoundingClientRect()
  const at = shape.getBoundingClientRect()
  const right = at.right - frame.left + 10
  return {
    left: right + width < frame.width ? right : Math.max(0, at.left - frame.left - width - 10),
    top: Math.max(0, Math.min(at.top - frame.top - 20, frame.height - room)),
  }
}

type BodyFiguresProps = {
  check: BodyCheck
  feels: BodyFeels
  work: ReadonlyMap<Muscle, MuscleWork>
}

/**
 * Two bodies side by side: what the training did, and how it feels, to say by clicking a part.
 * Pointing at a part lights it on both, with the sets behind it.
 */
export const BodyFigures = ({ check, feels, work }: BodyFiguresProps) => {
  const workBox = useRef<HTMLDivElement>(null)
  const feelBox = useRef<HTMLDivElement>(null)
  const [pointed, setPointed] = useState<(Spot & { on: 'work' | 'feel'; at: Place }) | null>(null)
  const [picked, setPicked] = useState<(Spot & { at: Place }) | null>(null)

  const workOf = (part: BodyPart) => (isMuscle(part) ? work.get(part) : undefined)
  const lit = (part: BodyPart) => (pointed?.part === part ? LIT : {})
  const pointOn = (on: 'work' | 'feel') => (spot: Spot | null) => {
    const box = on === 'work' ? workBox.current : feelBox.current
    setPointed(spot && { ...spot, on, at: besidePart(box, spot, 232, 150) })
  }
  const workText = (part: BodyPart) => {
    const done = workOf(part)
    if (isJoint(part)) return 'A joint: mark it if it hurts'
    return done ? GUESS_LABELS[done.guess] : 'Not trained in the last 7 days'
  }
  const feelText = (part: BodyPart, side: BodySide) => {
    const felt = feels.feels(part, side)
    return felt ? BODY_FEELING_LABELS[felt].toLowerCase() : ''
  }

  const tipOn = (on: 'work' | 'feel') =>
    pointed?.on === on &&
    !picked && (
      <div
        aria-hidden
        style={pointed.at}
        className="pointer-events-none absolute z-10 w-58 rounded-xl border bg-popover px-3.5 py-2.5 text-sm shadow-lg"
      >
        <strong className="font-semibold">{BODY_PART_LABELS[pointed.part]}</strong>
        {feelText(pointed.part, pointed.side) && (
          <p>You said: {feelText(pointed.part, pointed.side)}</p>
        )}
        <p>{workText(pointed.part)}</p>
        {workOf(pointed.part)?.sessions.map((session) => (
          <p key={`${session.exerciseId}-${session.day}`} className="text-muted-foreground">
            {session.name}, {session.sets} {session.sets === 1 ? 'set' : 'sets'},{' '}
            {shortDay(session.day)}
            {session.isMain ? '' : ' (helped)'}
          </p>
        ))}
      </div>
    )

  return (
    <>
      <Figures
        title="What you trained"
        about="And how it would usually feel by now. A guess, not a target."
        legend={(['likely', 'maybe', 'normal'] as const).map((guess) => (
          <li key={guess} className="flex items-center gap-1.5">
            <i
              className="size-3.5 rounded-sm bg-(--body-worked)"
              style={{ opacity: GUESS_OPACITY[guess] }}
            />
            {GUESS_LABELS[guess]}
          </li>
        ))}
      >
        <div ref={workBox} className="relative grid min-h-0 flex-1 grid-cols-2">
          {(['front', 'back'] as const).map((view) => (
            <BodyMap
              key={view}
              view={view}
              label={`What you trained, from the ${view}`}
              paint={(part) => {
                const done = workOf(part)
                return {
                  ...(done && {
                    fill: 'var(--body-worked)',
                    fillOpacity: GUESS_OPACITY[done.guess],
                  }),
                  ...lit(part),
                }
              }}
              onPoint={pointOn('work')}
              className="size-full min-h-0"
            />
          ))}
          {tipOn('work')}
        </div>
      </Figures>
      <Figures
        title="How it feels"
        about={
          check.marks.length > 0
            ? 'Click a part to change it. Anything not marked feels normal.'
            : check.isNew
              ? 'Click a part to say how it feels.'
              : 'You said everything felt normal.'
        }
        legend={BODY_FEELINGS.map((feeling) => (
          <li key={feeling} className="flex items-center gap-1.5">
            <FeelingSwatch feeling={feeling} />
            {BODY_FEELING_LABELS[feeling]}
          </li>
        ))}
      >
        <div ref={feelBox} className="relative grid min-h-0 flex-1 grid-cols-2">
          {(['front', 'back'] as const).map((view) => (
            <BodyMap
              key={view}
              view={view}
              label={`How your body feels, from the ${view}. Pick a part to say how it feels`}
              paint={(part, side) => {
                const felt = feels.feels(part, side)
                return { ...(felt && FEELING_PAINT[felt]), ...lit(part) }
              }}
              describe={feelText}
              onPick={(part, side) =>
                setPicked({
                  part,
                  side,
                  at: besidePart(feelBox.current, { part, side }, 236, 330),
                })
              }
              onPoint={pointOn('feel')}
              className="size-full min-h-0"
            />
          ))}
          {tipOn('feel')}
          {picked && (
            <FeelingPanel
              key={`${picked.part}-${picked.side}`}
              spot={picked}
              at={picked.at}
              check={check}
              feels={feels}
              onClose={() => {
                setPicked(null)
                // Back to the part it was opened from, for the keyboard.
                feelBox.current
                  ?.querySelector<SVGElement>(
                    `[role="button"][data-part="${picked.part}"][data-side="${picked.side}"]`,
                  )
                  ?.focus({ preventScroll: true })
                setPointed(null)
              }}
            />
          )}
        </div>
      </Figures>
    </>
  )
}

type Place = { left: number; top: number }

type FeelingPanelProps = {
  spot: Spot
  at: Place
  check: BodyCheck
  feels: BodyFeels
  onClose: () => void
}

const CHOICE =
  'flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left text-sm outline-none hover:bg-muted focus-visible:bg-muted aria-pressed:bg-muted aria-pressed:font-semibold'

/** How one part feels, on one side or both. Joints can only hurt. */
const FeelingPanel = ({
  spot: { part, side: clicked },
  at,
  check,
  feels,
  onClose,
}: FeelingPanelProps) => {
  const box = useRef<HTMLDivElement>(null)
  const isSplit = check.marks.some((mark) => mark.part === part && mark.side !== 'both')
  const [side, setSide] = useState<MarkSide>(isJoint(part) || isSplit ? clicked : 'both')
  const injury = feels.injuryAt(part, clicked)
  const felt = (one: BodySide) => feelingOf(check.marks, part, one)
  const current =
    side !== 'both' ? felt(side) : felt('left') === felt('right') ? felt('left') : undefined

  useEffect(() => {
    box.current?.querySelector<HTMLElement>('[data-choice]')?.focus({ preventScroll: true })
  }, [])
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
  })

  return (
    <div
      ref={box}
      role="dialog"
      aria-label={`${BODY_PART_LABELS[part]}: how it feels`}
      style={at}
      className="absolute z-20 flex w-59 flex-col gap-0.5 rounded-2xl border bg-popover p-2 text-popover-foreground shadow-xl"
    >
      <p className="px-2.5 pt-1 pb-1.5 font-semibold">{BODY_PART_LABELS[part]}</p>
      <div className="mb-1 flex">
        <Segments label="Side" value={side} options={SIDES} onChange={setSide} />
      </div>
      {BODY_FEELINGS.filter((feeling) => !isJoint(part) || feeling === 'hurts').map((feeling) => (
        <button
          key={feeling}
          type="button"
          data-choice
          aria-pressed={current === feeling}
          className={CHOICE}
          onClick={() => {
            check.mark(part, side, feeling)
            onClose()
          }}
        >
          <FeelingSwatch feeling={feeling} />
          {BODY_FEELING_LABELS[feeling]}
        </button>
      ))}
      <button
        type="button"
        data-choice
        aria-pressed={current === null && !injury}
        className={CHOICE}
        onClick={() => {
          check.mark(part, side, null)
          onClose()
        }}
      >
        <i className="size-4 rounded-sm bg-(--body-base)" />
        Feels normal
      </button>
      {injury && (
        <div className="mt-1 border-t pt-1">
          <p className="px-2.5 py-1 text-[13px] text-muted-foreground">
            {injuryName(injury)}: {injury.level} since {shortDay(injury.startedOn)}
          </p>
          {check.isToday && (
            <button
              type="button"
              className={CHOICE}
              onClick={() => {
                void feels.heal(injury)
                onClose()
              }}
            >
              It has healed
            </button>
          )}
        </div>
      )}
    </div>
  )
}
