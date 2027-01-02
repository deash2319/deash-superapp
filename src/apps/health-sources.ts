import 'server-only'
import { loadTrainingSummary } from './fitness'
import { FIRST_WORKOUT_KCAL, type HealthLog, type HealthStart } from './health'
import { loadFoodHistories } from './macros'

type Histories = NonNullable<Awaited<ReturnType<typeof loadFoodHistories>>>

const logOf = (
  name: string,
  { target, foods, burns, marks }: Histories['own'],
  names: Record<string, string>,
): HealthLog => ({
  name,
  target: { kcal: target.calories, proteinG: target.proteinG },
  foods: foods.map(({ eatenOn, calories, proteinG, meal }) => ({
    day: eatenOn,
    kcal: calories,
    proteinG,
    meal,
  })),
  burns: burns.map(({ id, burnedAt, kcal }) => ({
    at: burnedAt,
    kcal,
    name: names[id] ?? 'Exercise',
  })),
  skips: marks.flatMap(({ day, meal }) => (meal ? [{ day, meal }] : [])),
  answers: Object.fromEntries(
    marks.flatMap(({ day, said }) => (said === 'skipped' ? [] : [[day, said]])),
  ),
})

/**
 * What Macros and Fitness recorded, put together for Health (ADR-0028). Apps never import each
 * other; this file, like the hub's widgets, reads each through its public index and hands Health
 * its own types.
 */
export const loadHealthStart = async (): Promise<HealthStart | null> => {
  const [food, training] = await Promise.all([loadFoodHistories(), loadTrainingSummary()])
  if (!food || !training) return null
  return {
    own: logOf('You', food.own, training.names),
    other: food.other && logOf(food.other.name, food.other.history, training.names),
    weights: training.weights.map(({ measuredOn, weightKg }) => ({
      day: measuredOn,
      kg: weightKg,
    })),
    upNext: training.upNext,
    workoutKcal: training.usualLiftKcal ?? FIRST_WORKOUT_KCAL,
  }
}
