import type { DayKey } from './health-day.entity'
import type { DayAnswer, HealthLog } from './health-log.entity'

/** All that Health's own pages show, as `health-sources.ts` puts it together (ADR-0028). */
export type HealthStart = {
  own: HealthLog
  /** The other person in the household; null without one. */
  other: HealthLog | null
  /** Oldest first. */
  weights: { day: DayKey; kg: number }[]
  /** The routine's days, the next one first; empty without a routine. */
  upNext: string[]
  /** What a workout usually burns. */
  workoutKcal: number
}

/** For a first workout, before there is one to go by: about 50 minutes of lifting. */
export const FIRST_WORKOUT_KCAL = 250

/** The hand-over from the server; null when signed out or nothing could be read. */
export type LoadHealth = () => Promise<HealthStart | null>

/** Saves what was said about a day, or takes it back with null; false when it could not. */
export type SaveDayAnswer = (day: DayKey, answer: DayAnswer | null) => Promise<boolean>
