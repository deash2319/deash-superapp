/** The meals a day is grouped into, in the order they are shown. */
export const MEALS = ['breakfast', 'lunch', 'dinner', 'snack'] as const
export type Meal = (typeof MEALS)[number]

export const MEAL_LABELS: Record<Meal, string> = {
  breakfast: 'Breakfast',
  lunch: 'Lunch',
  dinner: 'Dinner',
  snack: 'Snack',
}

/**
 * How much of the food in the photo (or described) was eaten, in percent. The AI already sizes
 * the portion from the photo, so this only takes off what was left on the plate.
 */
export const EATEN_PERCENT = { min: 5, max: 100, step: 5 } as const

/** Where an entry's numbers came from (ADR-0002): typed in, or estimated by AI and maybe edited. */
export const ESTIMATE_SOURCES = ['manual', 'ai'] as const
export type EstimateSource = (typeof ESTIMATE_SOURCES)[number]

/** How sure the AI was about its estimate. */
export const AI_CONFIDENCES = ['low', 'medium', 'high'] as const
export type AiConfidence = (typeof AI_CONFIDENCES)[number]

/** Starting targets for a new person, from Deon's design; changed on the Targets screen. */
export const DEFAULT_TARGETS = { calories: 2200, proteinG: 130, carbsG: 250, fatG: 70 } as const

/** Energy per gram, used to check that typed-in macros and calories roughly agree. */
export const KCAL_PER_GRAM = { proteinG: 4, carbsG: 4, fatG: 9 } as const

/**
 * What kind of food a part of a meal mainly is (Deon, 30 Dec). A fixed list: the AI picks a word
 * from it and never a colour, so the same food is always drawn the same. `plain` is water, tea,
 * coffee and clear soup, which a drawing doesn't count.
 */
export const FOOD_KINDS = [
  'carbs',
  'protein',
  'vegetables',
  'fruit',
  'dairy',
  'sweets',
  'plain',
] as const
export type FoodKind = (typeof FOOD_KINDS)[number]

/** Food (`plate`) or a drink (`cup`), in the words the parts are saved with. */
export const SERVED_IN = ['plate', 'cup'] as const
export type ServedIn = (typeof SERVED_IN)[number]

/** Most parts one meal keeps; the estimate gives no more either. */
export const FOOD_PARTS_MAX = 12

export const FOOD_NAME_MAX_LENGTH = 120
export const NOTE_MAX_LENGTH = 300
/** What a person may type to describe a meal for the estimate. */
export const DESCRIPTION_MAX_LENGTH = 300
/** Most foods offered for a quick re-add. */
export const RECENT_FOODS_LIMIT = 8

/** Expected failures a use case returns instead of throwing; the screens turn them into words. */
export const MACROS_ERRORS = [
  'invalid-input',
  'not-found',
  'ai-not-configured',
  'ai-busy',
  'ai-unsure',
  'ai-failed',
  'signed-out',
  'no-household',
] as const

export type MacrosError = (typeof MACROS_ERRORS)[number]

/** How far back the screens can look, in days, today included. */
export const MACROS_DAYS_LOADED = 60
