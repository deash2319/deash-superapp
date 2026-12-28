import type { TrayChangeRepository } from '../application/aligner-tray-change.repository'
import { alignerDbError, type AlignerDb } from './aligner-household.supabase-repository'
import { TRAY_CHANGE_COLUMNS, toTrayChange, toTrayChangeRow } from './aligner.mappers'

/** Each tray change, in `aligner.tray_changes`. Reads skip deleted rows. */
export const createSupabaseTrayChangeRepository = ({
  client,
  householdId,
}: AlignerDb): TrayChangeRepository => {
  const table = () => client.schema('aligner').from('tray_changes')
  return {
    listForTreatment: async (treatmentId) => {
      const { data, error } = await table()
        .select(TRAY_CHANGE_COLUMNS)
        .eq('treatment_id', treatmentId)
        .eq('is_deleted', false)
        .order('started_at')
      if (error) throw alignerDbError('list tray changes', error)
      return data.map(toTrayChange)
    },
    add: async (change) => {
      const { error } = await table().insert(toTrayChangeRow(change, householdId))
      if (error) throw alignerDbError('add tray change', error)
    },
  }
}
