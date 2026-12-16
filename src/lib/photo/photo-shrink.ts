/**
 * Shrinking photos in the browser before they are sent: a phone photo is several megabytes, and
 * server actions take a few at most. Shared by every app that sends photos (Macros, Feedback).
 */

/** A photo ready to send to a server action, as base64 without the `data:` prefix. */
export type ShrunkPhoto = { mimeType: 'image/jpeg'; base64: string }

export type ShrinkOptions = {
  /** Longest side of the first try, in pixels. */
  maxSide: number
  /** Most base64 characters allowed; over it, a smaller, lower-quality copy is made. */
  maxBase64: number
  /** Longest side of the second try. */
  fallbackSide: number
  quality?: number
  fallbackQuality?: number
}

/** Loads an image from an address (usually a `blob:` one for a picked file). */
export const loadImage = (url: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error('Could not read that photo'))
    image.src = url
  })

/** Draws the image no bigger than `maxSide` on its long side, as JPEG base64. */
export const toJpeg = (image: HTMLImageElement, maxSide: number, quality: number) => {
  const scale = Math.min(1, maxSide / Math.max(image.naturalWidth, image.naturalHeight))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(image.naturalWidth * scale)
  canvas.height = Math.round(image.naturalHeight * scale)
  canvas.getContext('2d')?.drawImage(image, 0, 0, canvas.width, canvas.height)
  return canvas.toDataURL('image/jpeg', quality).replace(/^data:image\/jpeg;base64,/, '')
}

/** Shrinks an image already loaded; tries harder once if it is still too big. */
export const shrinkImage = (
  image: HTMLImageElement,
  { maxSide, maxBase64, fallbackSide, quality = 0.8, fallbackQuality = 0.6 }: ShrinkOptions,
): ShrunkPhoto => {
  const first = toJpeg(image, maxSide, quality)
  const base64 = first.length <= maxBase64 ? first : toJpeg(image, fallbackSide, fallbackQuality)
  return { mimeType: 'image/jpeg', base64 }
}

/**
 * Shrinks a photo to a JPEG small enough to send; tries harder once if it is still too big.
 * @example await shrinkPhoto(url, { maxSide: 1024, maxBase64: 900_000, fallbackSide: 768 })
 */
export const shrinkPhoto = async (url: string, options: ShrinkOptions): Promise<ShrunkPhoto> =>
  shrinkImage(await loadImage(url), options)

/** A square part of an image, in the image's own pixels. */
export type SquareArea = { x: number; y: number; size: number }

/** Draws a square part of an image at `side` pixels, as JPEG base64: a thumbnail. */
export const squareJpeg = (
  image: HTMLImageElement,
  { x, y, size }: SquareArea,
  side: number,
  quality = 0.7,
): ShrunkPhoto => {
  const canvas = document.createElement('canvas')
  canvas.width = side
  canvas.height = side
  canvas.getContext('2d')?.drawImage(image, x, y, size, size, 0, 0, side, side)
  const base64 = canvas.toDataURL('image/jpeg', quality).replace(/^data:image\/jpeg;base64,/, '')
  return { mimeType: 'image/jpeg', base64 }
}

/** A sent photo as an address an `<img>` can show, for previews and for sample data. */
export const toDataUrl = ({ mimeType, base64 }: ShrunkPhoto) => `data:${mimeType};base64,${base64}`
