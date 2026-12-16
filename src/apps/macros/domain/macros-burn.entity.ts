import { toDateKey, type DateKey } from './macros-day.entity'

/** Calories burnt by exercise, as another app (Gym) shared them through core. */
export type Burn = { id: string; appSlug: string; burnedAt: Date; kcal: number }

/** Calories burnt on a local day. */
export const burnedOn = (burns: readonly Burn[], dateKey: DateKey) =>
  burns
    .filter((burn) => toDateKey(burn.burnedAt) === dateKey)
    .reduce((sum, burn) => sum + burn.kcal, 0)

/** Room above the target line, so a day over target still fits on the bar. */
const HEADROOM = 1.25

/**
 * The day's calorie bar: the whole bar is what was eaten, its top part what exercise burnt, and
 * the coloured part below it the difference. Staying under the dashed target line with the
 * coloured part means the target was hit. Widths are shares of the bar's full length (0 to 1).
 */
export const calorieBar = (eaten: number, burned: number, target: number) => {
  const shown = Math.min(burned, eaten)
  const net = Math.max(0, eaten - burned)
  const scale = Math.max(target * HEADROOM, eaten, 1)
  return {
    net,
    netWidth: net / scale,
    burnedWidth: shown / scale,
    targetAt: target / scale,
    isOnTarget: net <= target,
  }
}
