import 'server-only'
import { summarizeDay } from '../domain/macros-summary.entity'
import { calorieBar } from '../domain/macros-burn.entity'
import { ZERO_NUTRITION, type Nutrition } from '../domain/macros-nutrition.entity'
import { createSupabaseBurnRepository } from '../infrastructure/macros-burn.supabase-repository'
import {
  createSupabaseFoodEntryRepository,
  type MacrosSupabaseContext,
} from '../infrastructure/macros-food-entry.supabase-repository'
import { createSupabaseTargetRepository } from '../infrastructure/macros-target.supabase-repository'
import { burnedOnDay } from './macros.assistant'

const DAY_MS = 86_400_000

/** A person's totals for a day, as Macros' Today shows them. */
export type FoodDay = {
  /** Null when nothing is logged on the day. */
  eaten: Nutrition | null
  /** What is held against the calorie target: eaten, less what exercise burnt. */
  netCalories: number
  /** Null for someone who never set their own. */
  target: Nutrition | null
}

type FoodDayOf = Pick<MacrosSupabaseContext, 'client' | 'householdId'> & {
  personId: string
  /** YYYY-MM-DD, in `timeZone`. */
  day: string
  timeZone: string
}

/**
 * One person's day of food as totals, for their Friend Card (ADR-0029): no food, meal or photo.
 * A friend's app asks with nobody signed in, so the person and their household are always given and
 * every query is filtered by both.
 */
export const loadFoodDay = async ({
  client,
  householdId,
  personId,
  day,
  timeZone,
}: FoodDayOf): Promise<FoodDay> => {
  const context = { client, householdId, userId: personId }
  // The day began at most 14 hours before UTC's; two days back covers every time zone.
  const since = new Date(Date.parse(`${day}T00:00:00Z`) - 2 * DAY_MS)
  const [entries, target, burns] = await Promise.all([
    createSupabaseFoodEntryRepository(context).listForPerson(personId, day),
    createSupabaseTargetRepository(context).findForPerson(personId),
    createSupabaseBurnRepository(context).listForPerson(personId, since),
  ])
  const { meals, totals } = summarizeDay(entries, day, target ?? ZERO_NUTRITION)
  const burned = burnedOnDay(burns, day, timeZone)
  return {
    eaten: meals.length > 0 ? totals : null,
    netCalories: calorieBar(totals.calories, burned, target?.calories ?? 0).net,
    target,
  }
}
