import 'server-only'
import { getViewer } from '@/lib/auth/viewer'
import { getPhoneTimeZone } from '@/lib/time-zone/phone-time-zone'
import { wallClockIn } from '@/lib/time-zone/wall-clock'
import type { BodyWeight } from '../domain/fitness-body-weight.entity'
import { toDayKey } from '../domain/fitness-day.entity'
import { routinesOn } from '../domain/fitness-routine.entity'
import { daysUpNext, usualLiftKcal } from '../domain/fitness-up-next.entity'
import { createSupabaseFitnessRepositories } from '../infrastructure/fitness-rows.supabase-repository'
import { loadBothWorkouts } from './fitness-workouts.queries'

/** What Health's food pages need to know about training. */
export type TrainingSummary = {
  /** Workout names by id, both people's: food history knows a burn only by its id. */
  names: Record<string, string>
  /** Oldest first; the asker's own. */
  weights: Pick<BodyWeight, 'measuredOn' | 'weightKg'>[]
  /** The routine's days, the next one first. */
  upNext: string[]
  usualLiftKcal: number | null
}

/** Null when signed out. Read as the person asking, so row-level security decides what is seen. */
export const loadTrainingSummary = async (): Promise<TrainingSummary | null> => {
  const viewer = await getViewer()
  if (!viewer.ok) return null
  const { client, householdId, userId } = viewer.value
  const repositories = createSupabaseFitnessRepositories(client, { householdId, userId })
  const timeZone = await getPhoneTimeZone()
  const today = timeZone ? wallClockIn(timeZone).slice(0, 10) : toDayKey(new Date())
  const [{ own, other }, weights, routines] = await Promise.all([
    loadBothWorkouts(),
    repositories.bodyWeights.list(),
    repositories.routines.list(),
  ])
  return {
    names: Object.fromEntries(
      [...own, ...(other?.workouts ?? [])].map((workout) => [workout.id, workout.name]),
    ),
    weights: weights
      .map(({ measuredOn, weightKg }) => ({ measuredOn, weightKg }))
      .sort((a, b) => a.measuredOn.localeCompare(b.measuredOn)),
    upNext: daysUpNext(routinesOn(routines, today).current, own),
    usualLiftKcal: usualLiftKcal(own),
  }
}
