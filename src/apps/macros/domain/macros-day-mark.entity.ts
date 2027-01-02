import { z } from 'zod'
import { MEALS, type Meal } from './macros.constants'
import { isDateKey, type DateKey } from './macros-day.entity'

/** The meals a day is expected to have, so one can be skipped; a snack is extra. */
export const MAIN_MEALS = ['breakfast', 'lunch', 'dinner'] as const satisfies readonly Meal[]
export type MainMeal = (typeof MAIN_MEALS)[number]

export const isMainMeal = (meal: Meal): meal is MainMeal =>
  MAIN_MEALS.some((mainMeal) => mainMeal === meal)

/** About a meal: `skipped`. About a whole day: `all` that was eaten is logged, or leave it `out`. */
export const DAY_SAID = ['skipped', 'all', 'out'] as const
export type DayAnswer = 'all' | 'out'

/** What a person said about one of their days. It is never a food and has no calories. */
export type DayMark = {
  personId: string
  day: DateKey
  said: (typeof DAY_SAID)[number]
  /** The meal skipped; null for a mark about the whole day. */
  meal: MainMeal | null
}

/** A mark to set, or to take back when `said` is null. */
export const dayMarkInputSchema = z
  .object({
    day: z.string().refine(isDateKey),
    said: z.enum(DAY_SAID).nullable(),
    meal: z.enum(MAIN_MEALS).nullable(),
  })
  .refine(({ said, meal }) => said === null || (said === 'skipped') === (meal !== null))
export type DayMarkInput = z.infer<typeof dayMarkInputSchema>

/** A day's skipped meals, in the day's order. */
export const skippedOn = (marks: readonly DayMark[], day: DateKey): MainMeal[] =>
  MEALS.filter(isMainMeal).filter((meal) =>
    marks.some((mark) => mark.day === day && mark.meal === meal),
  )

/** What was said about the whole day, or null. */
export const answerOn = (marks: readonly DayMark[], day: DateKey): DayAnswer | null => {
  const said = marks.find((mark) => mark.day === day && mark.meal === null)?.said
  return said === 'all' || said === 'out' ? said : null
}
