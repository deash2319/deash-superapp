import type { TargetRepository } from '../application/macros-target.repository'
import { throwIfFailed, type MacrosSupabaseContext } from './macros-food-entry.supabase-repository'
import { fromTargets, TARGET_COLUMNS, toTargets } from './macros.mappers'

/**
 * Daily targets, kept in `macros.targets`: one live row per person. Saving marks the old row
 * deleted and adds a new one, so earlier targets stay in the history (ADR-0003).
 */
export const createSupabaseTargetRepository = ({
  client,
  householdId,
  userId,
}: MacrosSupabaseContext): TargetRepository => {
  const table = () => client.schema('macros').from('targets')

  const markDeleted = (personId: string) =>
    table()
      .update({ is_deleted: true, deleted_at: new Date().toISOString(), deleted_by: userId })
      .eq('household_id', householdId)
      .eq('person_id', personId)
      .eq('is_deleted', false)
      .select('id')

  return {
    findForPerson: async (personId) => {
      const { data, error } = await table()
        .select(TARGET_COLUMNS)
        .eq('household_id', householdId)
        .eq('person_id', personId)
        .eq('is_deleted', false)
        .maybeSingle()
      throwIfFailed(error)
      return data ? toTargets(data) : null
    },

    save: async (targets) => {
      // The old row goes first: a unique index allows only one live row per person.
      const old = await markDeleted(targets.personId)
      throwIfFailed(old.error)
      const { error } = await table().insert({ ...fromTargets(targets), household_id: householdId })
      if (error) {
        // Put the old targets back, so a failed save never leaves the person with none.
        const ids = (old.data ?? []).map((row: { id: string }) => row.id)
        if (ids.length > 0) {
          await table()
            .update({ is_deleted: false, deleted_at: null, deleted_by: null })
            .in('id', ids)
        }
        throwIfFailed(error)
      }
    },
  }
}
