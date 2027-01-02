import type { PhotoUploads } from '../application/pins.ports'
import type { PinsSupabaseContext } from './pins-row.supabase-repository'

/**
 * Lets a photo be sent straight to the bucket. Opening an address needs the same right as adding a
 * photo, so the bucket's policy decides who gets one, and only in their own household's folder.
 */
export const createSupabaseUploads = (
  { client, householdId }: Pick<PinsSupabaseContext, 'client' | 'householdId'>,
  bucketName: string,
): PhotoUploads => {
  const bucket = () => client.storage.from(bucketName)
  return {
    open: async (path) => {
      const { data, error } = await bucket().createSignedUploadUrl(`${householdId}/${path}`)
      if (error) throw new Error(`pins: opening an upload failed: ${error.message}`)
      return { path, uploadUrl: data.signedUrl }
    },
    has: async (path) => {
      const { data } = await bucket().exists(`${householdId}/${path}`)
      return data
    },
  }
}
