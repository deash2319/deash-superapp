import { z } from 'zod'
import {
  FOOD_KINDS,
  FOOD_NAME_MAX_LENGTH,
  FOOD_PARTS_MAX,
  type FoodKind,
  type ServedIn,
} from './macros.constants'

/**
 * One part of a meal, such as the rice in chicken rice. Weights and calories are for the whole
 * portion, before "How much did you eat?", because a drawing only needs the shares.
 */
export type FoodPart = {
  name: string
  kind: FoodKind
  /** `cup` for a drink, `plate` for any other food. */
  servedIn: ServedIn
  /** Null when nobody measured it: a food typed in by hand. */
  grams: number | null
  calories: number | null
}

/** Meals saved before 31 Dec 2026 may say `bowl`: that is food too, so it is read as a plate. */
const servedInSchema = z
  .enum(['plate', 'bowl', 'cup'])
  .transform((word): ServedIn => (word === 'cup' ? 'cup' : 'plate'))

export const foodPartSchema = z.object({
  name: z.string().trim().min(1).max(FOOD_NAME_MAX_LENGTH),
  kind: z.enum(FOOD_KINDS),
  servedIn: servedInSchema,
  grams: z.number().min(0).max(5000).nullable(),
  calories: z.number().min(0).max(10_000).nullable(),
}) satisfies z.ZodType<FoodPart>

export const foodPartsSchema = z.array(foodPartSchema).max(FOOD_PARTS_MAX)

type Logged = { name: string; eatenAt: Date; parts?: readonly FoodPart[] | null }

const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()

/** The parts of the newest food logged under this name, or null when none has any. */
export const partsForName = (entries: readonly Logged[], name: string): FoodPart[] | null => {
  const newest = entries
    .filter((entry) => sameName(entry.name, name) && (entry.parts?.length ?? 0) > 0)
    .toSorted((a, b) => b.eatenAt.getTime() - a.eatenAt.getTime())[0]
  return newest?.parts ? [...newest.parts] : null
}

/**
 * New parts from the AI with the kinds the person chose last time for a food of the same name, so
 * a correction is made once. The new weights stay.
 */
export const withRememberedKinds = (
  parts: readonly FoodPart[],
  earlier: readonly FoodPart[] | null,
): FoodPart[] =>
  parts.map((part) => {
    const known = earlier?.find((old) => sameName(old.name, part.name))
    return known ? { ...part, kind: known.kind, servedIn: known.servedIn } : { ...part }
  })
