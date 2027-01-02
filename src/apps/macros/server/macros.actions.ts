'use server'

import { z } from 'zod'
import { generateObject, type AiError } from '@/integrations/ai/ai'
import type { Result } from '@/lib/result'
import { getViewer } from '@/lib/auth/viewer'
import { estimateMeal } from '../application/macros-estimate-meal.use-case'
import type { MacrosOverview } from '../application/macros-get-overview.use-case'
import type { FoodEntryInput } from '../application/macros-save-food-entry.use-case'
import {
  MEAL_PHOTO_TYPES,
  type EstimateMealError,
  type EstimateMealPort,
  type MealDescription,
} from '../application/macros.ports'
import {
  AI_CONFIDENCES,
  FOOD_KINDS,
  FOOD_PARTS_MAX,
  type MacrosError,
} from '../domain/macros.constants'
import { isDateKey } from '../domain/macros-day.entity'
import { dayMarkInputSchema, type DayMarkInput } from '../domain/macros-day-mark.entity'
import { foodEntryDraftSchema, type FoodEntry } from '../domain/macros-food-entry.entity'
import type { MealEstimate } from '../domain/macros-meal-estimate.entity'
import { targetsSchema, type Targets, type TargetsInput } from '../domain/macros-target.entity'
import { openMacros } from './macros.queries'

/** The estimate prompt (version 2026-12-31): item by item, with weights, hidden calories, kinds, food or drink. */
const SYSTEM = `You estimate the calories and macros of food for a food log in Singapore.
You get a description, a photo, or both. Estimate the amount actually shown in the photo or described,
not a standard serving, and work it out step by step:
1. Name every part of the meal separately: the rice or noodles, each meat, egg, vegetable, sauce,
   gravy, soup, side and drink.
2. Estimate each part's weight in grams (or millilitres for drinks and soup) from what is in the
   photo. A hand is often there for scale: an adult palm is about 8 cm across and 2 cm thick, a fist
   is about one cup, a thumb tip is about one teaspoon. Use plates (a hawker plate is about 23 cm),
   bowls, cups, cutlery and packaging too. A plate of rice is usually 200 to 300 g cooked.
3. Work out each part's calories from its weight, as eaten: cooked weight, with the cooking fat.
4. Do not miss the hidden calories that make estimates too low: oil from frying or stir-frying
   (a hawker stir-fry often has 1 to 2 tablespoons), oily rice such as chicken rice or nasi lemak,
   gravy, curry, coconut milk, sauces and dips, crispy bits, and sugar in drinks (a kopi or teh has
   about 2 teaspoons of sugar and condensed milk unless it says kosong or siew dai; bubble tea at
   100% sugar has about 8 teaspoons).
5. Add the parts up. The total calories must equal the sum of the items.
Know local dishes (hawker food, kopitiam drinks, bubble tea sugar levels) and their usual portions,
but only fall back on a typical serving when nothing in the photo or words shows the size.
If a size, weight or count is given, use it. If the photo or words show no food or drink, set isFood to false.
Give calories in kcal and protein, carbs and fat in grams. Make the numbers agree: calories should be close to
4 x protein + 4 x carbs + 9 x fat. Give a likely low and high for calories, and your confidence.
name is a short everyday name for the meal, like "Chicken rice" or "Kaya toast, kopi".
items lists each part from step 1 with its grams and calories, and:
- kind, what the part mainly is: carbs (rice, noodles, bread, potato, cereal), protein (meat, fish,
  egg, tofu, beans, nuts, soya milk, protein powder), vegetables, fruit, dairy (milk, condensed milk,
  cheese, yoghurt), sweets (sugar, kaya, cake, pastry, chips, gravy, sauces, oil) or plain (water,
  tea, coffee, clear soup). Go by what it is, not how it is cooked: fried chicken is protein.
- isDrink: true for anything you drink from a cup, glass, can or packet, false for all other food,
  soup included. Give a kopi's milk and sugar their own parts, each marked as a drink too.
checkTip is one short question about what would change
the estimate most and that the photo cannot answer, like "Was there oil or gravy under the rice?".
Do not ask about the portion size when the photo shows it.
With a photo, foodBox is the box around all the food and drink being logged, as shares of the photo:
x and y of its top-left corner, width and height, each from 0 to 1. Without a photo, set all four to 0.
Never give medical or diet advice.`

const number = z.number().min(0).max(10_000)

/** What Gemini is asked for. Numbers are loose here and tidied below, so 610.4 kcal is not a failure. */
const aiEstimateSchema = z.object({
  isFood: z.boolean(),
  name: z.string().max(200),
  items: z
    .array(
      z.object({
        name: z.string().max(200),
        grams: number,
        calories: number,
        kind: z.enum(FOOD_KINDS),
        isDrink: z.boolean(),
      }),
    )
    .max(FOOD_PARTS_MAX),
  calories: number,
  proteinG: number,
  carbsG: number,
  fatG: number,
  caloriesLow: number,
  caloriesHigh: number,
  confidence: z.enum(AI_CONFIDENCES),
  checkTip: z.string().max(300),
  foodBox: z.object({ x: number, y: number, width: number, height: number }),
})

const oneDecimal = (value: number) => Math.round(value * 10) / 10
const clip = (text: string, max: number) => text.trim().slice(0, max)

const toEstimate = (ai: z.output<typeof aiEstimateSchema>): MealEstimate => ({
  isFood: ai.isFood,
  name: clip(ai.name, 120) || 'Meal',
  items: ai.items
    .map((item) => ({
      name: clip(item.name, 120),
      calories: Math.round(item.calories),
      kind: item.kind,
      servedIn: item.isDrink ? ('cup' as const) : ('plate' as const),
      // Zero means the model gave no weight, so it is left out rather than shown as 0 g.
      ...(item.grams > 0 ? { grams: Math.round(item.grams) } : {}),
    }))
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
  // Shares of the photo; anything outside 0 to 1 or too small is dropped by tidyEstimate.
  foodBox: {
    x: Math.min(ai.foodBox.x, 1),
    y: Math.min(ai.foodBox.y, 1),
    width: Math.min(ai.foodBox.width, 1),
    height: Math.min(ai.foodBox.height, 1),
  },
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

const isSignedIn = async () => (await getViewer()).ok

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

const dateKeySchema = z.string().refine(isDateKey)
const idSchema = z.uuid()
const entryInputSchema = z.object({
  id: idSchema.nullable(),
  draft: foodEntryDraftSchema,
  photo: z.object({ mimeType: z.literal('image/jpeg'), base64: z.string().max(400_000) }).nullish(),
})

/** The person's targets and the foods they logged since `since`, from the database. */
export const getMacrosOverviewAction = async (
  since: string,
): Promise<Result<MacrosOverview, MacrosError>> => {
  if (!dateKeySchema.safeParse(since).success) return { ok: false, error: 'invalid-input' }
  const app = await openMacros()
  if (!app.ok) return app
  return { ok: true, value: await app.value.getOverview(since) }
}

/** Logs a food, or corrects one already logged, with the meal's thumbnail when there is one. */
export const saveFoodEntryAction = async (
  input: FoodEntryInput,
): Promise<Result<FoodEntry, MacrosError>> => {
  if (!entryInputSchema.safeParse(input).success) return { ok: false, error: 'invalid-input' }
  const app = await openMacros()
  if (!app.ok) return app
  return app.value.saveFoodEntry(input)
}

/** Takes a food off the day; the row is only marked deleted (ADR-0003). */
export const deleteFoodEntryAction = async (id: string): Promise<Result<void, MacrosError>> => {
  if (!idSchema.safeParse(id).success) return { ok: false, error: 'invalid-input' }
  const app = await openMacros()
  if (!app.ok) return app
  return app.value.deleteFoodEntry(id)
}

/** Puts back a food deleted by mistake (the Undo button). */
export const restoreFoodEntryAction = async (id: string): Promise<Result<void, MacrosError>> => {
  if (!idSchema.safeParse(id).success) return { ok: false, error: 'invalid-input' }
  const app = await openMacros()
  if (!app.ok) return app
  return app.value.restoreFoodEntry(id)
}

/** Marks a meal of the signed-in person skipped, or a day left out or complete, or takes it back. */
export const markDayAction = async (input: DayMarkInput): Promise<Result<void, MacrosError>> => {
  if (!dayMarkInputSchema.safeParse(input).success) return { ok: false, error: 'invalid-input' }
  const app = await openMacros()
  if (!app.ok) return app
  return app.value.markDay(input)
}

/** Sets the signed-in person's daily calories and macros. */
export const saveTargetsAction = async (
  input: TargetsInput,
): Promise<Result<Targets, MacrosError>> => {
  if (!targetsSchema.safeParse(input).success) return { ok: false, error: 'invalid-input' }
  const app = await openMacros()
  if (!app.ok) return app
  return app.value.saveTargets(input)
}
