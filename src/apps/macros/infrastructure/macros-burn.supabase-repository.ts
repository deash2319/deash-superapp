import { z } from 'zod'
import type { BurnRepository } from '../application/macros-burn.repository'
import type { Burn } from '../domain/macros-burn.entity'
import { throwIfFailed, type MacrosSupabaseContext } from './macros-food-entry.supabase-repository'

export const BURN_COLUMNS = 'id, app_slug, burned_at, kcal'

const burnRowSchema = z.object({
  id: z.string(),
  app_slug: z.string(),
  burned_at: z.coerce.date(),
  kcal: z.coerce.number(),
})

/** A `core.activity_burns` row as a Burn. */
export const toBurn = (row: unknown): Burn => {
  const parsed = burnRowSchema.parse(row)
  return { id: parsed.id, appSlug: parsed.app_slug, burnedAt: parsed.burned_at, kcal: parsed.kcal }
}

/**
 * Calories other apps (Gym) shared in `core.activity_burns`. Macros only reads them; RLS keeps
 * them to the household, and the read asks for the person's own (ADR-0017).
 */
export const createSupabaseBurnRepository = ({
  client,
  householdId,
}: MacrosSupabaseContext): BurnRepository => ({
  listForPerson: async (personId, since) => {
    const { data, error } = await client
      .schema('core')
      .from('activity_burns')
      .select(BURN_COLUMNS)
      .eq('household_id', householdId)
      .eq('person_id', personId)
      .eq('is_deleted', false)
      .gte('burned_at', since.toISOString())
      .order('burned_at', { ascending: false })
    throwIfFailed(error)
    return (data ?? []).map(toBurn)
  },
})
