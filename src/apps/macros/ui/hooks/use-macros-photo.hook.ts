import { useCallback, useEffect, useState } from 'react'
import { shrinkPhoto } from '@/lib/photo/photo-shrink'
import type { MealDescription } from '../../server/macros.container'

type MealPhoto = NonNullable<MealDescription['photo']>

/** Long side of the photo sent for an estimate: plenty to recognise food, small enough to send fast. */
const MAX_SIDE = 1024
/** Server actions take about 1 MB, so stay well under it. */
const MAX_BASE64 = 900_000

/** Shrinks a camera photo to a JPEG small enough to send; tries harder once if it is still big. */
const shrink = (url: string): Promise<MealPhoto> =>
  shrinkPhoto(url, { maxSide: MAX_SIDE, maxBase64: MAX_BASE64, fallbackSide: 768 })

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
