import {
  blobToInlinePhoto,
  toBase64,
  type InlinePhoto,
  type PhotoRepository,
} from './aligner-photo.repository'

type MemoryPhotoOptions = {
  /** Photos that already exist: path → address. */
  seed?: Readonly<Record<string, string>>
  /** Turns a picked file into an address; the browser passes `URL.createObjectURL`. */
  toUrl: (photo: Blob) => string
}

const DATA_URL = /^data:([^;,]+)(;base64)?,([\s\S]*)$/

/** The bytes inside a `data:` address, such as the sample photos, or null for any other kind. */
export const readDataUrl = (url: string): InlinePhoto | null => {
  const match = DATA_URL.exec(url)
  if (!match) return null
  const [, mimeType = '', isBase64, body = ''] = match
  return {
    mimeType,
    base64: isBase64 ? body : toBase64(new TextEncoder().encode(decodeURIComponent(body))),
  }
}

/** Photos held in memory: the fake for use-case tests and the store behind the sample data. */
export const createMemoryPhotoRepository = ({
  seed = {},
  toUrl,
}: MemoryPhotoOptions): PhotoRepository => {
  const urls = new Map(Object.entries(seed))
  const files = new Map<string, Blob>()
  return {
    save: async (path, photo) => {
      files.set(path, photo)
      urls.set(path, toUrl(photo))
    },
    urlsFor: async (paths) =>
      Object.fromEntries(
        paths.flatMap((path) => {
          const url = urls.get(path)
          return url === undefined ? [] : [[path, url] as const]
        }),
      ),
    read: async (path) => {
      const file = files.get(path)
      if (file) return blobToInlinePhoto(file)
      const url = urls.get(path)
      return url === undefined ? null : readDataUrl(url)
    },
  }
}
