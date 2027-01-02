import type { PhotoBucket } from '@/lib/photo/photo-bucket'
import { createMemoryPhotoBucket } from '@/lib/photo/photo-bucket.memory-repository'

const TONES = [
  ['#6b4a35', '#c99a6b'],
  ['#2f4034', '#8fa37a'],
  ['#4a3a4f', '#b58aa0'],
  ['#3a4552', '#93a7b5'],
  ['#5a3b2c', '#dcb58a'],
  ['#3d3b2f', '#b3a878'],
] as const

/** A quiet made-up photo: a table, a plate and some light, in tones that follow from its name. */
export const samplePhoto = (path: string) => {
  const seed = [...path].reduce((sum, letter) => (sum * 31 + letter.charCodeAt(0)) >>> 0, 7)
  const [dark, light] = TONES[seed % TONES.length] ?? TONES[0]
  const x = 120 + (seed % 160)
  const y = 330 + (seed % 90)
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 600"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${light}"/><stop offset="1" stop-color="${dark}"/></linearGradient></defs><rect width="400" height="600" fill="url(#g)"/><circle cx="${x}" cy="${y}" r="120" fill="${light}" opacity=".55"/><circle cx="${x}" cy="${y}" r="84" fill="${dark}" opacity=".5"/><circle cx="${x + 24}" cy="${y - 18}" r="40" fill="${light}" opacity=".7"/></svg>`
  return `data:image/svg+xml,${encodeURIComponent(svg)}`
}

/** The sample's photos: made-up ones, and whatever is added while it runs. */
export const createSampleMedia = (samplePaths: readonly string[]): PhotoBucket => {
  const added = createMemoryPhotoBucket()
  const samples = new Set(samplePaths)
  return {
    save: added.save,
    urlsFor: async (paths) => ({
      ...Object.fromEntries(
        paths.filter((path) => samples.has(path)).map((path) => [path, samplePhoto(path)]),
      ),
      ...(await added.urlsFor(paths)),
    }),
  }
}
