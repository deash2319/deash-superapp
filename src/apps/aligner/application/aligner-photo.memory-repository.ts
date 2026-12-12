import type { PhotoRepository } from './aligner-photo.repository'

type MemoryPhotoOptions = {
  /** Photos that already exist: path → address. */
  seed?: Readonly<Record<string, string>>
  /** Turns a picked file into an address; the browser passes `URL.createObjectURL`. */
  toUrl: (photo: Blob) => string
}

/** Photos held in memory: the fake for use-case tests and the store behind the sample data. */
export const createMemoryPhotoRepository = ({
  seed = {},
  toUrl,
}: MemoryPhotoOptions): PhotoRepository => {
  const urls = new Map(Object.entries(seed))
  return {
    save: async (path, photo) => {
      urls.set(path, toUrl(photo))
    },
    urlFor: async (path) => urls.get(path) ?? null,
  }
}
