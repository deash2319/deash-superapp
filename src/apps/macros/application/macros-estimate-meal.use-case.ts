import type { Result } from '@/lib/result'
import { DESCRIPTION_MAX_LENGTH, type MacrosError } from '../domain/macros.constants'
import { tidyEstimate, type MealEstimate } from '../domain/macros-meal-estimate.entity'
import type { MealDescription, EstimateMealPort, EstimateMealError } from './macros.ports'

type EstimateMealDeps = { estimator: EstimateMealPort }

/** A photo, base64 encoded, may be at most this long; the sheet shrinks photos well below it. */
export const MAX_PHOTO_BASE64_LENGTH = 1_400_000

const ERRORS: Record<EstimateMealError, MacrosError> = {
  'not-configured': 'ai-not-configured',
  busy: 'ai-busy',
  unsure: 'ai-unsure',
  failed: 'ai-failed',
}

const isValid = ({ text, photo }: MealDescription) => {
  const trimmed = text.trim()
  if (trimmed.length > DESCRIPTION_MAX_LENGTH) return false
  if (photo && photo.base64.length > MAX_PHOTO_BASE64_LENGTH) return false
  return trimmed.length > 0 || photo !== null
}

/**
 * Asks the AI how much is in a meal from a description, a photo or both. The answer is an
 * estimate for a regular portion; nothing is saved until the person checks it.
 */
export const estimateMeal =
  ({ estimator }: EstimateMealDeps) =>
  async (meal: MealDescription): Promise<Result<MealEstimate, MacrosError>> => {
    if (!isValid(meal)) return { ok: false, error: 'invalid-input' }
    const result = await estimator({ ...meal, text: meal.text.trim() })
    if (!result.ok) return { ok: false, error: ERRORS[result.error] }
    if (!result.value.isFood) {
      return { ok: false, error: 'ai-unsure' }
    }
    return { ok: true, value: tidyEstimate(result.value) }
  }
