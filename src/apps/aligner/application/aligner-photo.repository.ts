/** A photo's bytes, ready to hand to the AI inline. */
export type InlinePhoto = { mimeType: string; base64: string }

/** The largest photo sent to the AI. Check-in photos are well under this; a bigger one is left out. */
export const INLINE_PHOTO_MAX_BYTES = 4 * 1024 * 1024

/**
 * Where the photo files are kept. Paths are relative to the app's store; the Supabase version
 * puts the household's folder in front, as the `aligner-photos` bucket policy expects.
 */
export type PhotoRepository = {
  save: (path: string, photo: Blob) => Promise<void>
  /**
   * Addresses the photos can be shown from, by path, asked for all at once so the database is
   * called once per screen load. Missing files are left out.
   */
  urlsFor: (paths: readonly string[]) => Promise<Record<string, string>>
  /** The photo's bytes, or null when it is missing or too big to send to the AI. */
  read: (path: string) => Promise<InlinePhoto | null>
}

const CHUNK = 0x8000

/** Base64 of some bytes, with `btoa` so it runs the same on the server and in the browser. */
export const toBase64 = (bytes: Uint8Array) => {
  let binary = ''
  for (let start = 0; start < bytes.length; start += CHUNK) {
    binary += String.fromCharCode(...bytes.subarray(start, start + CHUNK))
  }
  return btoa(binary)
}

/** A file as an inline photo, or null when it is over the size limit. */
export const blobToInlinePhoto = async (blob: Blob): Promise<InlinePhoto | null> => {
  if (blob.size > INLINE_PHOTO_MAX_BYTES) return null
  const bytes = new Uint8Array(await blob.arrayBuffer())
  return { mimeType: blob.type || 'image/jpeg', base64: toBase64(bytes) }
}
