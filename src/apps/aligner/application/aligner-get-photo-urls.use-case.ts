import type { PhotoRepository } from './aligner-photo.repository'

/**
 * Addresses for the photos a screen is about to show, by path, signed in one call to the store.
 * Screens ask for these only when they show photos, so opening the app signs none.
 */
export const getPhotoUrls =
  ({ photos }: { photos: PhotoRepository }) =>
  async (paths: readonly string[]): Promise<Record<string, string>> => {
    const unique = [...new Set(paths)]
    return unique.length === 0 ? {} : photos.urlsFor(unique)
  }
