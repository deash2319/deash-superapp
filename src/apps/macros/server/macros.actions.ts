'use server'

import { z } from 'zod'
import { generateObject, type AiError } from '@/integrations/ai/ai'
import type { Result } from '@/lib/result'
import { supabaseEnv } from '@/lib/supabase/env'
import { createClient } from '@/lib/supabase/server'
import { estimateMeal } from '../application/macros-estimate-meal.use-case'
import {
  MEAL_PHOTO_TYPES,
  type EstimateMealError,
  type EstimateMealPort,
  type MealDescription,
} from '../application/macros.ports'
import { AI_CONFIDENCES, type MacrosError } from '../domain/macros.constants'
import type { MealEstimate } from '../domain/macros-meal-estimate.entity'

const SYSTEM = `You estimate the calories and macros of food for a food log in Singapore.
You get a description, a photo, or both. Estimate one regular portion of everything shown or described.
Know local dishes (hawker food, kopitiam drinks, bubble tea sugar levels) and common portion sizes.
If a size, weight or count is given, use it. If the photo or words show no food or drink, set isFood to false.
Give calories in kcal and protein, carbs and fat in grams. Make the numbers agree: calories should be close to
4 x protein + 4 x carbs + 9 x fat. Give a likely low and high for calories, and your confidence.
name is a short everyday name for the meal, like "Chicken rice" or "Kaya toast, kopi".
List the main items with their calories. checkTip is one short question about what would change
the estimate most, like "Was the rice a full plate?". Never give medical or diet advice.`

const number = z.number().min(0).max(10_000)

/** What Gemini is asked for. Numbers are loose here and tidied below, so 610.4 kcal is not a failure. */
const aiEstimateSchema = z.object({
  isFood: z.boolean(),
  name: z.string().max(200),
  items: z.array(z.object({ name: z.string().max(200), calories: number })).max(12),
  calories: number,
  proteinG: number,
  carbsG: number,
  fatG: number,
  caloriesLow: number,
  caloriesHigh: number,
  confidence: z.enum(AI_CONFIDENCES),
  checkTip: z.string().max(300),
})

const oneDecimal = (value: number) => Math.round(value * 10) / 10
const clip = (text: string, max: number) => text.trim().slice(0, max)

const toEstimate = (ai: z.output<typeof aiEstimateSchema>): MealEstimate => ({
  isFood: ai.isFood,
  name: clip(ai.name, 120) || 'Meal',
  items: ai.items
    .map((item) => ({ name: clip(item.name, 120), calories: Math.round(item.calories) }))
    .filter((item) => item.name.length > 0),
  nutrition: {
    calories: Math.round(ai.calories),
    proteinG: oneDecimal(ai.proteinG),
    carbsG: oneDecimal(ai.carbsG),
    fatG: oneDecimal(ai.fatG),
  },
  caloriesLow: Math.round(ai.caloriesLow),
  caloriesHigh: Math.round(ai.caloriesHigh),
  confidence: ai.confidence,
  checkTip: clip(ai.checkTip, 160),
})

const ERRORS: Record<AiError['kind'], EstimateMealError> = {
  'not-configured': 'not-configured',
  'rate-limited': 'busy',
  blocked: 'unsure',
  'invalid-output': 'failed',
  failed: 'failed',
}

/** The real estimator: Gemini through the shared AI helper (ADR-0002). */
const geminiEstimateMeal: EstimateMealPort = async ({ text, photo }) => {
  const result = await generateObject({
    task: 'macros-estimate',
    system: SYSTEM,
    messages: [
      {
        role: 'user',
        text: text || 'Estimate the food in this photo.',
        images: photo ? [photo] : [],
      },
    ],
    schema: aiEstimateSchema,
  })
  if (!result.ok) {
    console.error('macros estimate failed', result.error.kind, result.error.detail ?? '')
    return { ok: false, error: ERRORS[result.error.kind] }
  }
  return { ok: true, value: toEstimate(result.value) }
}

const descriptionSchema = z.object({
  text: z.string().max(1000),
  photo: z
    .object({ mimeType: z.enum(MEAL_PHOTO_TYPES), base64: z.string().max(2_000_000) })
    .nullable(),
})

const isSignedIn = async () => {
  if (!supabaseEnv()) return false
  const supabase = await createClient()
  const { data } = await supabase.auth.getClaims()
  return Boolean(data?.claims)
}

/**
 * Estimates a meal from a description, a photo or both. Runs on the server so the API key
 * never reaches the browser; only signed-in household members can use it.
 */
export const estimateMealAction = async (
  meal: MealDescription,
): Promise<Result<MealEstimate, MacrosError>> => {
  const parsed = descriptionSchema.safeParse(meal)
  if (!parsed.success) return { ok: false, error: 'invalid-input' }
  if (!(await isSignedIn())) return { ok: false, error: 'signed-out' }
  return estimateMeal({ estimator: geminiEstimateMeal })(parsed.data)
}
