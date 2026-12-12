import { useCallback, useEffect, useState } from 'react'
import type { MealDescription } from '../../server/macros.container'

type MealPhoto = NonNullable<MealDescription['photo']>

/** Long side of the photo sent for an estimate: plenty to recognise food, small enough to send fast. */
const MAX_SIDE = 1024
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

/** Shrinks a camera photo to a JPEG small enough to send; tries harder once if it is still big. */
const shrink = async (url: string): Promise<MealPhoto> => {
  const image = await loadImage(url)
  const first = toJpeg(image, MAX_SIDE, 0.8)
  const base64 = first.length <= MAX_BASE64 ? first : toJpeg(image, 768, 0.6)
  return { mimeType: 'image/jpeg', base64 }
}

/** The meal photo picked on the log sheet: a preview to show and the shrunk copy to send. */
export const useMacrosPhoto = () => {
  const [preview, setPreview] = useState<string | null>(null)
  const [photo, setPhoto] = useState<MealPhoto | null>(null)
  const [isReading, setIsReading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Object URLs hold the photo in memory until revoked.
  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview)
    },
    [preview],
  )

  const pick = useCallback(async (file: File | undefined) => {
    if (!file) return
    const url = URL.createObjectURL(file)
    setPreview(url)
    setPhoto(null)
    setError(null)
    setIsReading(true)
    try {
      setPhoto(await shrink(url))
    } catch {
      setError('Could not read that photo. Try another one.')
    } finally {
      setIsReading(false)
    }
  }, [])

  const clear = useCallback(() => {
    setPreview(null)
    setPhoto(null)
    setError(null)
  }, [])

  return { preview, photo, isReading, error, pick, clear }
}
