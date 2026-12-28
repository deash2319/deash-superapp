import { blobToInlinePhoto, type PhotoRepository } from '../application/aligner-photo.repository'
import { alignerDbError, type AlignerDb } from './aligner-household.supabase-repository'
import { fromStoragePath, toStoragePath } from './aligner.mappers'

export const ALIGNER_PHOTO_BUCKET = 'aligner-photos'

/** How long a photo's address works. The screens fetch new ones each time they load data. */
export const PHOTO_URL_SECONDS = 60 * 60

/** Photo files in the private `aligner-photos` bucket, shown through signed addresses. */
export const createSupabasePhotoRepository = ({
  client,
  householdId,
}: Pick<AlignerDb, 'client' | 'householdId'>): PhotoRepository => {
  const bucket = () => client.storage.from(ALIGNER_PHOTO_BUCKET)
  return {
    save: async (path, photo) => {
      // No upsert: the bucket has no update policy, and a replaced photo gets a new path.
      const { error } = await bucket().upload(toStoragePath(householdId, path), photo, {
        contentType: photo.type || 'image/jpeg',
      })
      if (error) throw alignerDbError('upload photo', error)
    },
    urlsFor: async (paths) => {
      if (paths.length === 0) return {}
      const { data, error } = await bucket().createSignedUrls(
        paths.map((path) => toStoragePath(householdId, path)),
        PHOTO_URL_SECONDS,
      )
      if (error) throw alignerDbError('sign photo addresses', error)
      return Object.fromEntries(
        data.flatMap(({ path, signedUrl }) =>
          path && signedUrl ? [[fromStoragePath(householdId, path), signedUrl] as const] : [],
        ),
      )
    },
    read: async (path) => {
      // Downloaded as the signed-in person, so the bucket policy still decides who can read it.
      const { data, error } = await bucket().download(toStoragePath(householdId, path))
      if (error) return null
      return blobToInlinePhoto(data)
    },
  }
}
