import type { ShrunkPhoto } from './photo-shrink'

/**
 * Photos in one storage bucket, inside one household's folder. Paths given and returned are the
 * part after the folder, so callers never handle another household's names.
 */
export type PhotoBucket = {
  /** Writes a photo once; a photo is never replaced, a new one gets a new path. */
  save: (path: string, photo: ShrunkPhoto) => Promise<void>
  /** Addresses to show each photo, by path; a path that cannot be shown is left out. */
  urlsFor: (paths: readonly string[]) => Promise<Record<string, string>>
}
