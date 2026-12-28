import { createSupabasePhotoBucket } from '@/lib/photo/photo-bucket.supabase-repository'
import type { FeedbackDb } from './feedback-note.supabase-repository'
import type { FeedbackPhotoRepository } from './feedback-photo.repository'

export const FEEDBACK_PHOTO_BUCKET = 'feedback-photos'

/**
 * Screenshots in the private `feedback-photos` bucket, under the household's folder, so the
 * bucket's policy only lets its members write or read them.
 */
export const createSupabaseFeedbackPhotoRepository = ({
  client,
  householdId,
}: Pick<FeedbackDb, 'client' | 'householdId'>): FeedbackPhotoRepository =>
  createSupabasePhotoBucket({
    client,
    bucket: FEEDBACK_PHOTO_BUCKET,
    householdId,
    owner: 'feedback',
  })
