import { useCallback, useEffect, useState } from 'react'
import { shrinkPhoto } from '@/lib/photo/photo-shrink'
import type { MealDescription, MealThumbnail } from '../../server/macros.container'
import { readPhotoTakenAt } from './macros-photo-taken-at'

type MealPhoto = NonNullable<MealDescription['photo']>

/** Long side of the photo sent for an estimate: plenty to recognise food, small enough to send fast. */
const MAX_SIDE = 1024
/** Server actions take about 1 MB, so stay well under it. */
const MAX_BASE64 = 900_000

/** The gallery's copy: small and compressed, since it is only ever shown as a thumbnail. */
const THUMB = { maxSide: 480, maxBase64: 120_000, fallbackSide: 360, quality: 0.7 }

/** Shrinks a camera photo to a JPEG small enough to send; tries harder once if it is still big. */
const shrink = (url: string): Promise<MealPhoto> =>
  shrinkPhoto(url, { maxSide: MAX_SIDE, maxBase64: MAX_BASE64, fallbackSide: 768 })

/**
 * The meal photo picked on the log sheet: a preview to show, the copy sent for the estimate, a
 * thumbnail kept for the gallery, and when it was taken (for a photo picked from the phone's
 * photos, so it can be logged on that day).
 */
export const useMacrosPhoto = () => {
  const [preview, setPreview] = useState<string | null>(null)
  const [photo, setPhoto] = useState<MealPhoto | null>(null)
  const [thumb, setThumb] = useState<MealThumbnail | null>(null)
  const [takenAt, setTakenAt] = useState<Date | null>(null)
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
    setThumb(null)
    setTakenAt(null)
    setError(null)
    setIsReading(true)
    try {
      const [estimateCopy, galleryCopy, taken] = await Promise.all([
        shrink(url),
        shrinkPhoto(url, THUMB),
        readPhotoTakenAt(file, new Date()),
      ])
      setPhoto(estimateCopy)
      setThumb(galleryCopy)
      setTakenAt(taken)
    } catch {
      setError('Could not read that photo. Try another one.')
    } finally {
      setIsReading(false)
    }
  }, [])

  const clear = useCallback(() => {
    setPreview(null)
    setPhoto(null)
    setThumb(null)
    setTakenAt(null)
    setError(null)
  }, [])

  return { preview, photo, thumb, takenAt, isReading, error, pick, clear }
}
