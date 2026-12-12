/**
 * Where the photo files are kept. Paths are relative to the app's store; the Supabase version
 * puts the household's folder in front, as the `aligner-photos` bucket policy expects.
 */
export type PhotoRepository = {
  save: (path: string, photo: Blob) => Promise<void>
  /** An address the photo can be shown from, or null when the file is missing. */
  urlFor: (path: string) => Promise<string | null>
}
