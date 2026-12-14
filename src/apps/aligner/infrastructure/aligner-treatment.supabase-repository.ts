import type { TreatmentRepository } from '../application/aligner-treatment.repository'
import { alignerDbError, type AlignerDb } from './aligner-household.supabase-repository'
import { TREATMENT_COLUMNS, toTreatment, toTreatmentRow } from './aligner.mappers'

/** The signed-in wearer's treatment in `aligner.treatments`. */
export const createSupabaseTreatmentRepository = ({
  client,
  householdId,
  userId,
}: AlignerDb): TreatmentRepository => {
  const table = () => client.schema('aligner').from('treatments')
  return {
    findCurrent: async () => {
      const { data, error } = await table()
        .select(TREATMENT_COLUMNS)
        .eq('household_id', householdId)
        .eq('wearer_id', userId)
        .eq('is_deleted', false)
        .maybeSingle()
      if (error) throw alignerDbError('find treatment', error)
      return data ? toTreatment(data) : null
    },
    save: async (treatment) => {
      // Upsert: adds the row the first time, and changes it after that (same id).
      const { error } = await table().upsert(toTreatmentRow(treatment, householdId))
      if (error) throw alignerDbError('save treatment', error)
    },
  }
}
