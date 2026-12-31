import { z } from 'zod'
import { MEALS, type Meal } from '../domain/macros.constants'
import type { DateKey } from '../domain/macros-day.entity'
import { throwIfFailed, type MacrosSupabaseContext } from './macros-food-entry.supabase-repository'

/** One food's day, meal, calories and protein: all a long look back needs. */
export type FoodTotal = { eatenOn: DateKey; calories: number; proteinG: number; meal: Meal }

/** PostgREST returns at most 1,000 rows per request, so years of food are read page by page. */
export const TOTALS_PAGE_SIZE = 1000

const totalRowSchema = z.object({
  eaten_on: z.string(),
  calories: z.coerce.number(),
  protein_g: z.coerce.number(),
  meal: z.enum(MEALS),
})

/** Every food a person ever logged, as totals only. */
export const listFoodTotals = async (
  { client, householdId }: MacrosSupabaseContext,
  personId: string,
): Promise<FoodTotal[]> => {
  const totals: FoodTotal[] = []
  for (let from = 0; ; from += TOTALS_PAGE_SIZE) {
    const { data, error } = await client
      .schema('macros')
      .from('food_entries')
      .select('id, eaten_on, calories, protein_g, meal')
      .eq('household_id', householdId)
      .eq('person_id', personId)
      .eq('is_deleted', false)
      .order('id')
      .range(from, from + TOTALS_PAGE_SIZE - 1)
    throwIfFailed(error)
    for (const row of data ?? []) {
      const { eaten_on, calories, protein_g, meal } = totalRowSchema.parse(row)
      totals.push({ eatenOn: eaten_on, calories, proteinG: protein_g, meal })
    }
    if (!data || data.length < TOTALS_PAGE_SIZE) return totals
  }
}
