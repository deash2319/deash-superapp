import type { PhotoComparisonRepository } from '../application/aligner-photo-comparison.repository'
import { alignerDbError, type AlignerDb } from './aligner-household.supabase-repository'
import {
  PHOTO_COMPARISON_COLUMNS,
  softDeleteColumns,
  toPhotoComparison,
  toPhotoComparisonRow,
} from './aligner.mappers'

/** Saved AI comparisons, in `aligner.photo_comparisons`. Reads skip deleted rows. */
export const createSupabasePhotoComparisonRepository = ({
  client,
  householdId,
  userId,
}: AlignerDb): PhotoComparisonRepository => {
  const table = () => client.schema('aligner').from('photo_comparisons')
  return {
    findForPair: async (first, second) => {
      const { data, error } = await table()
        .select(PHOTO_COMPARISON_COLUMNS)
        .in('earlier_checkin_id', [first, second])
        .in('later_checkin_id', [first, second])
        .eq('is_deleted', false)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle()
      if (error) throw alignerDbError('find comparison', error)
      return data ? toPhotoComparison(data) : null
    },
    save: async (comparison) => {
      const { error } = await table().insert(toPhotoComparisonRow(comparison, householdId))
      if (error) throw alignerDbError('save comparison', error)
    },
    softDelete: async (id) => {
      // DECISION: the row stays; it is only marked deleted — ADR-0003
      const { error } = await table()
        .update(softDeleteColumns(userId, new Date()))
        .eq('id', id)
        .eq('is_deleted', false)
      if (error) throw alignerDbError('delete comparison', error)
    },
  }
}
