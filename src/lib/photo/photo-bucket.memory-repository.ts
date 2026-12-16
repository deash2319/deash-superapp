import type { PhotoBucket } from './photo-bucket'
import { toDataUrl, type ShrunkPhoto } from './photo-shrink'

/** Photos held in memory, shown as `data:` addresses: for tests and sample data (ADR-0007). */
export const createMemoryPhotoBucket = (): PhotoBucket => {
  const photos = new Map<string, ShrunkPhoto>()
  return {
    save: async (path, photo) => {
      photos.set(path, photo)
    },
    urlsFor: async (paths) =>
      Object.fromEntries(
        paths.flatMap((path) => {
          const photo = photos.get(path)
          return photo ? [[path, toDataUrl(photo)] as const] : []
        }),
      ),
  }
}
