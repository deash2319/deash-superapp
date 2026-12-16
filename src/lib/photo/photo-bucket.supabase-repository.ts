import type { SupabaseClient } from '@supabase/supabase-js'
import type { PhotoBucket } from './photo-bucket'

/** How long a photo's address works; screens read their data again when the app comes back. */
export const PHOTO_URL_SECONDS = 60 * 60

type SupabasePhotoBucketOptions = {
  /** A client acting as the signed-in person, so the bucket's policy decides access. */
  client: SupabaseClient
  bucket: string
  /** The household's folder, the first part of every path in the bucket. */
  householdId: string
  /** Names the app in error messages, such as "macros". */
  owner: string
}

/** Turns base64 into the bytes Supabase uploads. */
const toBytes = (base64: string) => Uint8Array.from(atob(base64), (char) => char.charCodeAt(0))

/**
 * Photos in a private Supabase bucket, under `<household_id>/<path>`, shown through signed
 * addresses. A failed upload throws (it is unexpected); a failed signing only loses the pictures.
 */
export const createSupabasePhotoBucket = ({
  client,
  bucket: name,
  householdId,
  owner,
}: SupabasePhotoBucketOptions): PhotoBucket => {
  const bucket = () => client.storage.from(name)
  const prefix = `${householdId}/`
  return {
    save: async (path, photo) => {
      // No upsert: buckets have no update policy, and a photo is written once.
      const { error } = await bucket().upload(`${prefix}${path}`, toBytes(photo.base64), {
        contentType: photo.mimeType,
      })
      if (error) throw new Error(`${owner}: upload photo failed: ${error.message}`)
    },
    urlsFor: async (paths) => {
      if (paths.length === 0) return {}
      const unique = [...new Set(paths)]
      const { data, error } = await bucket().createSignedUrls(
        unique.map((path) => `${prefix}${path}`),
        PHOTO_URL_SECONDS,
      )
      if (error) {
        console.error(`${owner}: signing photos failed`, error.message)
        return {}
      }
      return Object.fromEntries(
        data.flatMap(({ path, signedUrl }) =>
          path?.startsWith(prefix) && signedUrl
            ? [[path.slice(prefix.length), signedUrl] as const]
            : [],
        ),
      )
    },
  }
}
