/** The meals a day is grouped into, in the order they are shown. */
export const MEALS = ['breakfast', 'lunch', 'dinner', 'snack'] as const
export type Meal = (typeof MEALS)[number]

export const MEAL_LABELS: Record<Meal, string> = {
  breakfast: 'Breakfast',
  lunch: 'Lunch',
  dinner: 'Dinner',
  snack: 'Snack',
}

/** Portion sizes offered after an estimate, and how much each scales the regular portion. */
export const PORTIONS = ['small', 'regular', 'large'] as const
export type Portion = (typeof PORTIONS)[number]

export const PORTION_FACTORS: Record<Portion, number> = {
  small: 0.75,
  regular: 1,
  large: 1.3,
}

export const PORTION_LABELS: Record<Portion, string> = {
  small: 'Small',
  regular: 'Regular',
  large: 'Large',
}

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
