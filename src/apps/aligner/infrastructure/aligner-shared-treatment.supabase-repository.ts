import { z } from 'zod'
import type { SharedTreatmentRepository } from '../application/aligner-shared-treatment.repository'
import { alignerDbError, type AlignerDb } from './aligner-household.supabase-repository'
import { TREATMENT_COLUMNS, toTreatment } from './aligner.mappers'

const profileSchema = z.object({ display_name: z.string() })

/**
 * Another wearer's live treatment in the household, with their name from `core.profiles`.
 * Reading it is all the app does: the database only lets a treatment's own wearer change it.
 */
export const createSupabaseSharedTreatmentRepository = ({
  client,
  householdId,
  userId,
}: AlignerDb): SharedTreatmentRepository => ({
  findShared: async () => {
    const { data, error } = await client
      .schema('aligner')
      .from('treatments')
      .select(TREATMENT_COLUMNS)
      .eq('household_id', householdId)
      .neq('wearer_id', userId)
      .eq('is_deleted', false)
      .order('created_at')
      .limit(1)
      .maybeSingle()
    if (error) throw alignerDbError('find shared treatment', error)
    if (!data) return null
    const treatment = toTreatment(data)

    const profile = await client
      .schema('core')
      .from('profiles')
      .select('display_name')
      .eq('id', treatment.wearerId)
      .maybeSingle()
    if (profile.error) throw alignerDbError('find wearer name', profile.error)
    const parsed = profileSchema.safeParse(profile.data)
    const wearerName = parsed.success ? parsed.data.display_name.trim() || null : null
    return { treatment, wearerName }
  },
})
