import type { PhotoBucket } from '@/lib/photo/photo-bucket'
import type { Result } from '@/lib/result'
import type { MealEstimate } from '../domain/macros-meal-estimate.entity'

/** Makes the id for a new row, so a row has its id before it is saved anywhere. */
export type NewId = () => string

/** Photo types the estimate accepts; the log sheet turns any camera photo into a JPEG. */
export const MEAL_PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const

/** A meal to estimate: words, a photo, or both. */
export type MealDescription = {
  text: string
  photo: { mimeType: (typeof MEAL_PHOTO_TYPES)[number]; base64: string } | null
}

/** Why an estimate could not be made, in terms the app can act on. */
export type EstimateMealError = 'not-configured' | 'busy' | 'unsure' | 'failed'

/**
 * Guesses a meal's calories and macros. The real one asks Gemini on the server (ADR-0002);
 * tests pass a fake. It must never be built in the browser, because it holds the API key.
 */
export type EstimateMealPort = (
  meal: MealDescription,
) => Promise<Result<MealEstimate, EstimateMealError>>

/**
 * Meal thumbnails, kept for the photo gallery. Paths are `<yyyy>/<file>.jpg` inside the
 * household's folder of the `macros-photos` bucket.
 */
export type MealPhotoRepository = PhotoBucket

/** A thumbnail sent with a food to save, shrunk to a small JPEG on the phone. */
export type MealThumbnail = { mimeType: 'image/jpeg'; base64: string }
