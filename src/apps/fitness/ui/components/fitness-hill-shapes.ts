import type { CardioHill, LiftHill } from '../../domain/fitness-hills.entity'

const r = (value: number) => Math.round(value * 10) / 10

/** Peaks below this share of the best all look alike, so small gains near the top show. */
const FLOOR = 0.42

/** A peak's height for a share of the best, up to `height`. */
export const heightOf = (share: number, height: number) =>
  height * Math.min(1, Math.max(0.08, (share - FLOOR) / (1 - FLOOR)))

type Place = { x: number; ground: number; width: number; height: number }

/** A jagged hill with one peak for each set, and how high its tallest peak stands. */
export const liftHill = (
  { peaks }: Pick<LiftHill, 'peaks'>,
  { x, ground, width, height }: Place,
) => {
  const edge = 1.8
  const each = (width - 2 * edge) / Math.max(1, peaks.length)
  const at = (share: number) => r(ground - heightOf(share, height))
  const best = Math.max(...peaks)
  const valley = at(best * 0.72)
  const path = peaks
    .map((share, index) => {
      const left = x + edge + index * each
      return `L${r(left + each * 0.18)} ${at(share * 0.92)}L${r(left + each * 0.34)} ${at(share)}L${r(left + each * 0.48)} ${at(share * 0.93)}L${r(left + each)} ${valley}`
    })
    .join('')
  return {
    path: `M${r(x + edge)} ${ground}V${valley}${path}V${ground}z`,
    top: at(best),
  }
}

/** A smooth hill, wider and taller for longer. */
export const cardioHill = (
  { minutes }: Pick<CardioHill, 'minutes'>,
  { x, ground, width, height }: Place,
) => {
  const top = r(ground - height * (0.2 + 0.5 * Math.min(1, minutes / 60)))
  const middle = r(x + width / 2)
  return {
    path: `M${r(x + 2)} ${ground}C${r(x + width * 0.26)} ${ground} ${r(x + width * 0.28)} ${top} ${middle} ${top}S${r(x + width * 0.74)} ${ground} ${r(x + width - 2)} ${ground}z`,
    top,
  }
}

/** Colours of the kinds of lift, the same in History and Plan. */
export const TONES = {
  push: 'var(--lift-push)',
  pull: 'var(--lift-pull)',
  legs: 'var(--lift-legs)',
  core: 'var(--lift-core)',
} as const

/** A thread's look: thick for heavier, thin for the same, dashed for lighter, dotted for new. */
export const THREADS = {
  up: { strokeWidth: 6.5, strokeDasharray: undefined },
  same: { strokeWidth: 2.4, strokeDasharray: undefined },
  down: { strokeWidth: 3.2, strokeDasharray: '9 7' },
  new: { strokeWidth: 2.8, strokeDasharray: '1 7' },
} as const
export type ThreadKind = keyof typeof THREADS

export const threadFor = (change: number): ThreadKind =>
  change > 0 ? 'up' : change < 0 ? 'down' : 'same'
