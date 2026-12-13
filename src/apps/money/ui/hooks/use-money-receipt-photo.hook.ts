import type { ReceiptPhoto } from '../../server/money.container'

/** Long side of a receipt photo: enough to read small print, small enough to send fast. */
const MAX_SIDE = 1600
const SMALLER_SIDE = 1200
/** Server actions take about 1 MB, so stay well under it. */
const MAX_BASE64 = 900_000

const loadImage = (url: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error('Could not read that photo'))
    image.src = url
  })

const toJpeg = (image: HTMLImageElement, maxSide: number, quality: number) => {
  const scale = Math.min(1, maxSide / Math.max(image.naturalWidth, image.naturalHeight))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(image.naturalWidth * scale)
  canvas.height = Math.round(image.naturalHeight * scale)
  canvas.getContext('2d')?.drawImage(image, 0, 0, canvas.width, canvas.height)
  return canvas.toDataURL('image/jpeg', quality).replace(/^data:image\/jpeg;base64,/, '')
}

/**
 * Shrinks a receipt photo to a JPEG small enough to send, trying harder once if it is still
 * big. Returns null when the browser cannot read the file as a picture.
 */
export const shrinkReceiptPhoto = async (file: File): Promise<ReceiptPhoto | null> => {
  const url = URL.createObjectURL(file)
  try {
    const image = await loadImage(url)
    const first = toJpeg(image, MAX_SIDE, 0.8)
    const base64 = first.length <= MAX_BASE64 ? first : toJpeg(image, SMALLER_SIDE, 0.6)
    return { mimeType: 'image/jpeg', base64 }
  } catch {
    return null
  } finally {
    URL.revokeObjectURL(url)
  }
}

/** Turns the photo picked on Split into what the receipt reader takes. Stable across renders. */
export const useMoneyReceiptPhoto = () => shrinkReceiptPhoto
