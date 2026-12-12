import type { Result } from '@/lib/result'
import type { AlignerError } from '../domain/aligner.constants'
import type { PhotoCheckinRepository } from './aligner-photo-checkin.repository'

type DeleteCheckinDeps = { checkins: PhotoCheckinRepository }

/** Removes a week's photos from the app; the row is only marked deleted (ADR-0003). */
export const deleteCheckin =
  ({ checkins }: DeleteCheckinDeps) =>
  async (id: string): Promise<Result<void, AlignerError>> => {
    if (!(await checkins.findById(id))) return { ok: false, error: 'not-found' }
    await checkins.softDelete(id)
    return { ok: true, value: undefined }
  }
