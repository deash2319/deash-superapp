import {
  CARDIO_ACTIVITIES,
  LIFTING_METS,
  MAX_WORKOUT_KCAL,
  RESTING_MET,
  STANDING_MET,
  type SetEffort,
} from './fitness.constants'
import { kmPerHour, type CardioEntry } from './fitness-workout.entity'

/**
 * Active kcal = (MET − 1) × body weight in kg × hours: the Compendium's standard estimate without
 * what the body burns at rest, up to the most a workout holds. Macros adds this to a target that
 * already covers rest, so counting it here would count it twice (ADR-0005 amendment, 30 Dec).
 */
const activeKcal = (met: number, bodyWeightKg: number, seconds: number) =>
  Math.min(
    MAX_WORKOUT_KCAL,
    Math.round(Math.max(0, met - RESTING_MET) * bodyWeightKg * (seconds / 3600)),
  )

const KMH_PER_MPH = 1.609

/** Lowest speed in mph and the MET from there up, fastest first (2024 Compendium). */
type SpeedBands = readonly (readonly [fromMph: number, met: number])[]

/** Level walking: codes 17231, 17230, 17220, 17200, 17190, 17170, 17152 and 17151. */
const WALK_BANDS: SpeedBands = [
  [5, 8.5],
  [4.5, 7],
  [4, 5.5],
  [3.5, 4.8],
  [2.8, 3.8],
  [2.5, 3],
  [2, 2.8],
  [0, 2.3],
]

/** Cycling outdoors: codes 01060, 01050, 01040, 01030, 01020, 01019 and 01018. */
const CYCLE_BANDS: SpeedBands = [
  [20, 16.8],
  [16, 12],
  [14, 10],
  [12, 8],
  [10, 6.8],
  [8, 5.8],
  [0, 3.5],
]

const bandMet = (bands: SpeedBands, kmh: number) =>
  bands.find(([fromMph]) => kmh / KMH_PER_MPH >= fromMph)?.[1] ?? RESTING_MET

type Effort = Pick<
  CardioEntry,
  'activity' | 'durationSeconds' | 'distanceMeters' | 'intensity' | 'activePercent'
>

/** MET worked out from speed, for the activities where speed says more than how it felt. */
const metFromSpeed = (activity: Effort['activity'], kmh: number) => {
  // Running costs more the faster it is; about 1 MET per km/h between 8 and 13 km/h.
  if (activity === 'run') return Math.min(16, Math.max(6, kmh * 1.03))
  if (activity === 'walk') return bandMet(WALK_BANDS, kmh)
  if (activity === 'cycle') return bandMet(CYCLE_BANDS, kmh)
  return null
}

const metOf = (entry: Effort) => {
  const kmh = kmPerHour(entry)
  const bySpeed = kmh === null ? null : metFromSpeed(entry.activity, kmh)
  const met = bySpeed ?? CARDIO_ACTIVITIES[entry.activity].met[entry.intensity ?? 'moderate']
  // The rest of a dance session is standing and watching, not dancing.
  const share = (entry.activePercent ?? 100) / 100
  return share * met + (1 - share) * STANDING_MET
}

/** The MET of a lifting session from how hard its sets were, as far as that is known. */
export const liftingMet = (efforts: readonly SetEffort[]) =>
  efforts.length === 0
    ? LIFTING_METS.easy
    : efforts.reduce((sum, effort) => sum + LIFTING_METS[effort], 0) / efforts.length

/** A rough figure from time and effort; the AI coach can refine it with the sets done. */
export const liftingCalories = (
  bodyWeightKg: number,
  minutes: number,
  efforts: readonly SetEffort[] = [],
) => activeKcal(liftingMet(efforts), bodyWeightKg, minutes * 60)

export const cardioCalories = (bodyWeightKg: number, entry: Effort) =>
  activeKcal(metOf(entry), bodyWeightKg, entry.durationSeconds)
