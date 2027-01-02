import { useMemo } from 'react'
import { shrinkImage, toDataUrl, type ShrinkOptions } from '@/lib/photo/photo-shrink'
import {
  PLAIN_COVER,
  readCoverColours,
  type CoverColours,
} from '../../domain/nook-cover-colour.entity'
import type { FoundCover } from '../../domain/nook-lookup.entity'
import type { CoverInput } from '../../server/nook.container'
import { attempt, useNookStore } from './use-nook-store.hook'

/** A cover picked for a book and not saved yet: what is sent, and how it looks meanwhile. */
export type ChosenCover = { input: CoverInput; src: string | null; colours: CoverColours }

export const PLAIN_CHOICE: ChosenCover = {
  input: { kind: 'plain' },
  src: null,
  colours: PLAIN_COVER,
}

/** Covers are kept at about this size: sharp on a phone, and small enough to load by the dozen. */
const KEPT: ShrinkOptions = { maxSide: 480, maxBase64: 400_000, fallbackSide: 360 }

/** Enough dots to know a cover's colours. */
const SAMPLE = { width: 40, height: 60 }

/** Google's covers may be shown but not copied (ADR-0032), so the book keeps the link. */
const GOOGLE = 'https://books.google.com/'

const loadPicture = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image()
    // Without it a picture from another site may be shown, but not read or kept.
    image.crossOrigin = 'anonymous'
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error('picture did not load'))
    image.src = src
  })

const coloursOf = (image: HTMLImageElement): CoverColours => {
  const canvas = document.createElement('canvas')
  canvas.width = SAMPLE.width
  canvas.height = SAMPLE.height
  const pen = canvas.getContext('2d', { willReadFrequently: true })
  if (!pen) return PLAIN_COVER
  pen.drawImage(image, 0, 0, SAMPLE.width, SAMPLE.height)
  const { data } = pen.getImageData(0, 0, SAMPLE.width, SAMPLE.height)
  return readCoverColours(data) ?? PLAIN_COVER
}

const choosePicture = async (src: string): Promise<ChosenCover | null> => {
  try {
    const image = await loadPicture(src)
    const photo = shrinkImage(image, KEPT)
    const colours = coloursOf(image)
    return { input: { kind: 'photo', photo, ...colours }, src: toDataUrl(photo), colours }
  } catch {
    return null
  }
}

/** Turns a catalogue's cover, a photo or a pasted link into one to save; null when it cannot. */
export const useNookCoverReader = () => {
  const { app } = useNookStore()
  return useMemo(
    () => ({
      fromCatalogue: async ({ url }: Pick<FoundCover, 'url'>): Promise<ChosenCover | null> => {
        const loaded = await attempt(() => app.loadCover(url))
        const chosen = loaded.ok
          ? await choosePicture(`data:${loaded.value.mimeType};base64,${loaded.value.base64}`)
          : null
        if (!url.startsWith(GOOGLE)) return chosen
        const colours = chosen?.colours ?? PLAIN_COVER
        return { input: { kind: 'link', url, ...colours }, src: url, colours }
      },
      fromFile: async (file: File): Promise<ChosenCover | null> => {
        const src = URL.createObjectURL(file)
        try {
          return await choosePicture(src)
        } finally {
          URL.revokeObjectURL(src)
        }
      },
      /** Only the browser opens it, and only if that site lets other pages read its pictures. */
      fromLink: async (link: string): Promise<ChosenCover | null> =>
        /^https:\/\//i.test(link.trim()) ? choosePicture(link.trim()) : null,
    }),
    [app],
  )
}
