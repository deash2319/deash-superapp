import type { PhotoCheckinRepository } from '../application/aligner-photo-checkin.repository'
import { alignerDbError, type AlignerDb } from './aligner-household.supabase-repository'
import {
  PHOTO_CHECKIN_COLUMNS,
  softDeleteColumns,
  toPhotoCheckin,
  toPhotoCheckinRow,
} from './aligner.mappers'

/** The weekly photo check-ins, in `aligner.photo_checkins`. Reads skip deleted rows. */
export const createSupabasePhotoCheckinRepository = ({
  client,
  householdId,
  userId,
}: AlignerDb): PhotoCheckinRepository => {
  const table = () => client.schema('aligner').from('photo_checkins')
  return {
    listForTreatment: async (treatmentId) => {
      const { data, error } = await table()
        .select(PHOTO_CHECKIN_COLUMNS)
        .eq('treatment_id', treatmentId)
        .eq('is_deleted', false)
        .order('taken_on', { ascending: false })
      if (error) throw alignerDbError('list check-ins', error)
      return data.map((row) => toPhotoCheckin(row, householdId))
    },
    findById: async (id) => {
      const { data, error } = await table()
        .select(PHOTO_CHECKIN_COLUMNS)
        .eq('id', id)
        .eq('is_deleted', false)
        .maybeSingle()
      if (error) throw alignerDbError('find check-in', error)
      return data ? toPhotoCheckin(data, householdId) : null
    },
    save: async (checkin) => {
      const { error } = await table().upsert(toPhotoCheckinRow(checkin, householdId))
      if (error) throw alignerDbError('save check-in', error)
    },
    softDelete: async (id) => {
      // DECISION: the row and its photos stay; it is only marked deleted — ADR-0003
      const { error } = await table()
        .update(softDeleteColumns(userId, new Date()))
        .eq('id', id)
        .eq('is_deleted', false)
      if (error) throw alignerDbError('delete check-in', error)
    },
  }
}
