import type { OutBreakRepository } from '../application/aligner-out-break.repository'
import { alignerDbError, type AlignerDb } from './aligner-household.supabase-repository'
import { OUT_BREAK_COLUMNS, softDeleteColumns, toOutBreak, toOutBreakRow } from './aligner.mappers'

/** The times the aligners were out, in `aligner.out_breaks`. Reads skip deleted rows. */
export const createSupabaseOutBreakRepository = ({
  client,
  householdId,
  userId,
}: AlignerDb): OutBreakRepository => {
  const table = () => client.schema('aligner').from('out_breaks')
  return {
    listForTreatment: async (treatmentId) => {
      const { data, error } = await table()
        .select(OUT_BREAK_COLUMNS)
        .eq('treatment_id', treatmentId)
        .eq('is_deleted', false)
        .order('started_at')
      if (error) throw alignerDbError('list breaks', error)
      return data.map(toOutBreak)
    },
    findById: async (id) => {
      const { data, error } = await table()
        .select(OUT_BREAK_COLUMNS)
        .eq('id', id)
        .eq('is_deleted', false)
        .maybeSingle()
      if (error) throw alignerDbError('find break', error)
      return data ? toOutBreak(data) : null
    },
    save: async (outBreak) => {
      const { error } = await table().upsert(toOutBreakRow(outBreak, householdId))
      if (error) throw alignerDbError('save break', error)
    },
    softDelete: async (id) => {
      // DECISION: never DELETE; the row is marked deleted instead — ADR-0003
      const { error } = await table()
        .update(softDeleteColumns(userId, new Date()))
        .eq('id', id)
        .eq('is_deleted', false)
      if (error) throw alignerDbError('delete break', error)
    },
  }
}
