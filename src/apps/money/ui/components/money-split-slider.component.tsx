'use client'

import { CodeIcon } from 'lucide-react'
import { useRef, type KeyboardEvent, type PointerEvent } from 'react'
import { cn } from '@/lib/utils'
import {
  labelledStops,
  nearestStop,
  splitLabel,
  splitSpoken,
} from '../../domain/money-split-preset.entity'

/** One side of the bar: whose it is, and what it comes to. */
export type SplitSide = { name: string; text: string }

type MoneySplitSliderProps = {
  /** My percentage. */
  mine: number
  /** Where it stops, lowest first. */
  stops: readonly number[]
  partnerName: string
  left: SplitSide
  right: SplitSide
  onChange: (mine: number) => void
}

/** Keeps something centred at a percentage of the bar, and inside it at the ends. */
const placeAt = (percent: number, room: string) => `clamp(${room}, ${percent}%, 100% - ${room})`

/** Each side keeps room for its amount, so the bar's edge can sit a little off its percentage. */
const SIDE_ROOM = '6.5rem'
const edgeAt = (mine: number) =>
  mine === 0 || mine === 100 ? placeAt(mine, '1rem') : placeAt(mine, SIDE_ROOM)

/** Long amounts are written smaller, since the narrow side of a phone has room for about 80 px. */
const sizeFor = (text: string) => {
  if (text.length > 9) return 'text-xs'
  return text.length > 8 ? 'text-sm' : ''
}

const Side = ({ name, text, className }: SplitSide & { className: string }) => (
  <div className={cn('flex min-w-0 flex-col justify-center px-3', className)}>
    <span className="truncate text-xs">{name}</span>
    <span className={cn('font-bold whitespace-nowrap', sizeFor(text))}>{text}</span>
  </div>
)

/**
 * How a bill splits, as one bar: my part on the left, the other's on the right, and a handle
 * between them that stops only at the saved splits.
 */
export const MoneySplitSlider = ({
  mine,
  stops,
  partnerName,
  left,
  right,
  onChange,
}: MoneySplitSliderProps) => {
  const bar = useRef<HTMLDivElement>(null)
  /** Where the finger and the split were when the drag began; null when nothing is dragged. */
  const grabbed = useRef<{ x: number; mine: number } | null>(null)
  const moveTo = (next: number | undefined) => {
    if (next !== undefined && next !== mine) onChange(next)
  }

  const onKeyDown = (event: KeyboardEvent) => {
    const at = stops.indexOf(mine)
    const targets: Record<string, number | undefined> = {
      ArrowRight: stops[at + 1],
      ArrowUp: stops[at + 1],
      ArrowLeft: stops[at - 1],
      ArrowDown: stops[at - 1],
      Home: stops[0],
      End: stops.at(-1),
    }
    if (!(event.key in targets)) return
    event.preventDefault()
    moveTo(targets[event.key])
  }

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    grabbed.current = { x: event.clientX, mine }
    // Keeps the drag going when the finger slides off the handle.
    event.currentTarget.setPointerCapture?.(event.pointerId)
  }
  const onPointerMove = (event: PointerEvent) => {
    const width = bar.current?.getBoundingClientRect().width ?? 0
    const from = grabbed.current
    if (!from || width === 0) return
    // By how far the finger went, not where it is: near the ends the handle is drawn further in
    // than its split, and touching it must not change anything.
    moveTo(nearestStop(from.mine + ((event.clientX - from.x) / width) * 100, stops))
  }
  const onPointerEnd = () => {
    grabbed.current = null
  }

  return (
    <div className="flex flex-col">
      <div ref={bar} data-testid="split-bar" className="relative flex h-14 gap-1">
        {mine > 0 && (
          <div
            className="flex shrink-0 rounded-xl bg-primary text-primary-foreground"
            style={{ width: mine === 100 ? '100%' : `calc(${edgeAt(mine)} - 0.125rem)` }}
          >
            <Side {...left} className={mine === 100 ? 'pr-9' : 'pr-5'} />
          </div>
        )}
        {mine < 100 && (
          <div className="flex min-w-0 flex-1 justify-end rounded-xl bg-secondary text-secondary-foreground">
            <Side {...right} className={cn('items-end', mine === 0 ? 'pl-9' : 'pl-5')} />
          </div>
        )}
        <div
          role="slider"
          tabIndex={0}
          aria-label="Split"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={mine}
          aria-valuetext={splitSpoken(mine, partnerName)}
          onKeyDown={onKeyDown}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerEnd}
          onPointerCancel={onPointerEnd}
          className="group absolute top-1/2 flex size-11 -translate-1/2 cursor-grab touch-none items-center justify-center rounded-full outline-none"
          style={{ left: edgeAt(mine) }}
        >
          <span className="flex size-7 items-center justify-center rounded-full border bg-popover text-popover-foreground shadow-md group-focus-visible:ring-3 group-focus-visible:ring-ring/50">
            <CodeIcon aria-hidden className="size-3.5" />
          </span>
        </div>
      </div>
      <div data-shortcuts className="relative h-11">
        {labelledStops(stops, mine).map((stop) => (
          <button
            key={stop}
            type="button"
            aria-pressed={stop === mine}
            onClick={() => moveTo(stop)}
            className={cn(
              'absolute top-0 flex h-11 min-w-10 -translate-x-1/2 items-center justify-center rounded-md text-xs whitespace-nowrap text-muted-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
              stop === mine && 'font-bold text-(--app-link)',
            )}
            style={{ left: placeAt(stop, '1.25rem') }}
          >
            {splitLabel(stop)}
          </button>
        ))}
      </div>
    </div>
  )
}
