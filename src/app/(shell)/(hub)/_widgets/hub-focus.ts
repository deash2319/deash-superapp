import { z } from 'zod'

/** Where this browser keeps the timer. Nothing about it is saved anywhere else. */
export const FOCUS_KEY = 'hub-focus'
export const FOCUS_MINUTES = { min: 1, max: 180, start: 25 } as const

const MINUTE_MS = 60_000

const focusSchema = z.object({
  minutes: z.number().int().min(FOCUS_MINUTES.min).max(FOCUS_MINUTES.max),
  /** When a running timer ends. Counting from it keeps the time right through a sleeping tab. */
  endsAt: z.number().nullable(),
  /** What was left when it was paused. */
  leftMs: z.number().min(0).nullable(),
})
export type Focus = z.output<typeof focusSchema>

export const IDLE_FOCUS: Focus = { minutes: FOCUS_MINUTES.start, endsAt: null, leftMs: null }

/** The kept timer; a fresh one when there is none or it makes no sense. */
export const parseFocus = (kept: string | null): Focus => {
  try {
    const parsed = focusSchema.safeParse(JSON.parse(kept ?? 'null'))
    return parsed.success ? parsed.data : IDLE_FOCUS
  } catch {
    return IDLE_FOCUS
  }
}

export type FocusPhase = 'idle' | 'running' | 'paused' | 'done'

export const focusPhase = ({ endsAt, leftMs }: Focus, now: number): FocusPhase => {
  if (endsAt !== null) return endsAt > now ? 'running' : 'done'
  return leftMs === null ? 'idle' : 'paused'
}

export const focusLeft = ({ minutes, endsAt, leftMs }: Focus, now: number) =>
  endsAt !== null ? Math.max(0, endsAt - now) : (leftMs ?? minutes * MINUTE_MS)

export const startFocus = (focus: Focus, now: number): Focus => ({
  ...focus,
  endsAt:
    now + (focusPhase(focus, now) === 'done' ? focus.minutes * MINUTE_MS : focusLeft(focus, now)),
  leftMs: null,
})

export const pauseFocus = (focus: Focus, now: number): Focus => ({
  ...focus,
  endsAt: null,
  leftMs: focusLeft(focus, now),
})

export const resetFocus = ({ minutes }: Focus): Focus => ({ ...IDLE_FOCUS, minutes })

/** Typed minutes kept within what the timer takes; null while the box is empty. */
export const typedMinutes = (typed: string) => {
  const minutes = Number.parseInt(typed, 10)
  if (Number.isNaN(minutes)) return null
  return Math.min(FOCUS_MINUTES.max, Math.max(FOCUS_MINUTES.min, minutes))
}

/** "25:00", counting a part of a second as a whole one, so it reads 0:00 only at the end. */
export const focusClock = (leftMs: number) => {
  const seconds = Math.ceil(leftMs / 1000)
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}
