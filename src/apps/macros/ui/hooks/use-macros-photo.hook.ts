import { useCallback, useEffect, useRef, useState } from 'react'
import { loadImage, shrinkImage, squareJpeg } from '@/lib/photo/photo-shrink'
import {
  centerCrop,
  cropAroundBox,
  type Crop,
  type FoodBox,
  type PhotoSize,
} from '../../domain/macros-thumbnail.entity'
import type { MealDescription, MealThumbnail } from '../../server/macros.container'
import { readPhotoTakenAt } from '@/lib/photo/photo-taken-at'

type MealPhoto = NonNullable<MealDescription['photo']>

/** Long side of the photo sent for an estimate: plenty to recognise food, small enough to send fast. */
const MAX_SIDE = 1024
/** Server actions take about 1 MB, so stay well under it. */
const MAX_BASE64 = 900_000

/** The gallery's thumbnail: a 480 px square, compressed, as it is only shown small. */
export const THUMB_SIDE = 480

/** Who chose the thumbnail's square: the middle by default, then the AI, unless you moved it. */
export type CropSource = 'centre' | 'ai' | 'you'

/**
 * The meal photo picked on a sheet: a preview to show, the copy sent for the estimate, the square
 * kept as its thumbnail, and when it was taken (so a photo from the phone's photos can be logged
 * on that day). The thumbnail is drawn from the square when saving, so the square can change
 * until then: the AI moves it onto the food, and you can move or zoom it.
 */
export const useMacrosPhoto = () => {
  const [preview, setPreview] = useState<string | null>(null)
  const [photo, setPhoto] = useState<MealPhoto | null>(null)
  const [size, setSize] = useState<PhotoSize | null>(null)
  const [crop, setCropState] = useState<Crop | null>(null)
  const [cropSource, setCropSource] = useState<CropSource>('centre')
  const [takenAt, setTakenAt] = useState<Date | null>(null)
  const [isReading, setIsReading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const image = useRef<HTMLImageElement | null>(null)

  // Object URLs hold the photo in memory until revoked.
  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview)
    },
    [preview],
  )

  const reset = () => {
    image.current = null
    setPhoto(null)
    setSize(null)
    setCropState(null)
    setCropSource('centre')
    setTakenAt(null)
    setError(null)
  }

  const pick = useCallback(async (file: File | undefined) => {
    if (!file) return
    const url = URL.createObjectURL(file)
    setPreview(url)
    reset()
    setIsReading(true)
    try {
      const [loaded, taken] = await Promise.all([
        loadImage(url),
        readPhotoTakenAt(file, new Date()),
      ])
      const natural = { width: loaded.naturalWidth, height: loaded.naturalHeight }
      image.current = loaded
      setPhoto(shrinkImage(loaded, { maxSide: MAX_SIDE, maxBase64: MAX_BASE64, fallbackSide: 768 }))
      setSize(natural)
      setCropState(centerCrop(natural))
      setTakenAt(taken)
    } catch {
      setError('Could not read that photo. Try another one.')
    } finally {
      setIsReading(false)
    }
  }, [])

  /** Puts the square around the food the AI found, unless you already chose one. */
  const frameFood = useCallback(
    (box: FoodBox | null) => {
      if (!box || !size || cropSource === 'you') return
      setCropState(cropAroundBox(box, size))
      setCropSource('ai')
    },
    [size, cropSource],
  )

  /** The square you chose by moving or zooming it. */
  const setCrop = useCallback((next: Crop) => {
    setCropState(next)
    setCropSource('you')
  }, [])

  /** Draws the thumbnail from the chosen square; null without a photo. */
  const thumbnail = useCallback((): MealThumbnail | null => {
    if (!image.current || !crop) return null
    return squareJpeg(image.current, crop, THUMB_SIDE, 0.7)
  }, [crop])

  const clear = useCallback(() => {
    setPreview(null)
    reset()
  }, [])

  return {
    preview,
    photo,
    size,
    crop,
    cropSource,
    takenAt,
    isReading,
    error,
    pick,
    frameFood,
    setCrop,
    thumbnail,
    clear,
  }
}

export type MacrosPhoto = ReturnType<typeof useMacrosPhoto>
