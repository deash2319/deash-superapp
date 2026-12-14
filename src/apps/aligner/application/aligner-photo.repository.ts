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
}
