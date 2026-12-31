/**
 * Sample data the app runs on in the browser while the screens are reviewed. It stands in for
 * the database, so it lives with the other outside-world code.
 */
import type { FoodKind, Meal, ServedIn } from '../domain/macros.constants'
import { addDaysToKey, toDateKey } from '../domain/macros-day.entity'
import type { FoodEntry } from '../domain/macros-food-entry.entity'
import type { FoodPart } from '../domain/macros-food-part.entity'
import type { Nutrition } from '../domain/macros-nutrition.entity'

/** The person the sample data belongs to, until sign-in gives the real one. */
export const MOCK_PERSON_ID = 'mock-person'

type SampleFood = [meal: Meal, hour: number, name: string, nutrition: Nutrition, ai: boolean]

const food = (calories: number, proteinG: number, carbsG: number, fatG: number): Nutrition => ({
  calories,
  proteinG,
  carbsG,
  fatG,
})

/** Today matches Deon's design: kaya toast and kopi, chicken rice, bubble tea. */
const TODAY: SampleFood[] = [
  ['breakfast', 8, 'Kaya toast, kopi', food(340, 9, 48, 13), false],
  ['lunch', 13, 'Chicken rice', food(610, 30, 72, 22), true],
  ['snack', 16, 'Bubble tea', food(480, 4, 85, 14), true],
]

/** A rotating week of Singapore meals, so the Week view has something to show. */
const DAYS: SampleFood[][] = [
  [
    ['breakfast', 8, 'Overnight oats', food(380, 16, 55, 10), false],
    ['lunch', 12, 'Fish soup with rice', food(520, 34, 62, 12), true],
    ['dinner', 19, 'Salmon, rice and greens', food(690, 42, 66, 26), true],
  ],
  [
    ['breakfast', 8, 'Kaya toast, kopi', food(340, 9, 48, 13), false],
    ['lunch', 13, 'Nasi lemak', food(780, 26, 86, 36), true],
    ['dinner', 20, 'Yong tau foo', food(450, 30, 40, 18), true],
    ['snack', 16, 'Protein shake', food(160, 30, 5, 2), false],
  ],
  [
    ['breakfast', 9, 'Eggs on toast', food(420, 24, 34, 20), false],
    ['lunch', 12, 'Chicken rice', food(610, 30, 72, 22), true],
    ['dinner', 19, 'Char kway teow', food(740, 22, 80, 38), true],
  ],
  [
    ['breakfast', 8, 'Greek yoghurt and berries', food(250, 20, 28, 6), false],
    ['lunch', 13, 'Mixed rice, two veg one meat', food(640, 28, 78, 22), true],
    ['dinner', 19, 'Chicken breast, potato, salad', food(560, 48, 45, 18), true],
    ['snack', 15, 'Banana', food(105, 1, 27, 0), false],
  ],
]

const part = (
  name: string,
  kind: FoodKind,
  grams: number,
  servedIn: ServedIn = 'plate',
): FoodPart => ({ name, kind, servedIn, grams, calories: null })

/** What some of the meals were made of; the rest have none, as older entries do. */
const PARTS: Record<string, FoodPart[]> = {
  'Kaya toast, kopi': [
    part('Toast', 'carbs', 70),
    part('Eggs', 'protein', 100),
    part('Kaya', 'sweets', 30),
    part('Coffee', 'plain', 150, 'cup'),
    part('Condensed milk', 'dairy', 25, 'cup'),
  ],
  'Chicken rice': [
    part('Rice', 'carbs', 250),
    part('Chicken', 'protein', 120),
    part('Cucumber', 'vegetables', 40),
  ],
  'Bubble tea': [
    part('Tea', 'plain', 300, 'cup'),
    part('Milk', 'dairy', 100, 'cup'),
    part('Pearls and sugar', 'sweets', 80, 'cup'),
  ],
  'Overnight oats': [
    part('Oats', 'carbs', 90, 'bowl'),
    part('Milk', 'dairy', 110, 'bowl'),
    part('Banana', 'fruit', 60, 'bowl'),
  ],
  'Salmon, rice and greens': [
    part('Salmon', 'protein', 150),
    part('Rice', 'carbs', 180),
    part('Greens', 'vegetables', 120),
  ],
  Banana: [part('Banana', 'fruit', 118)],
  'Protein shake': [
    part('Protein powder', 'protein', 40, 'cup'),
    part('Milk', 'dairy', 250, 'cup'),
  ],
}

const at = (dateKey: string, hour: number) => {
  const [year = 0, month = 1, day = 1] = dateKey.split('-').map(Number)
  return new Date(year, month - 1, day, hour)
}

const toEntries = (dateKey: string, foods: SampleFood[], now: Date): FoodEntry[] =>
  foods
    .map(([meal, hour, name, nutrition, ai], index) => ({
      id: `mock-${dateKey}-${index}`,
      personId: MOCK_PERSON_ID,
      eatenOn: dateKey,
      eatenAt: at(dateKey, hour),
      meal,
      name,
      eatenPercent: ai ? 100 : null,
      nutrition,
      estimateSource: ai ? ('ai' as const) : ('manual' as const),
      aiConfidence: ai ? ('medium' as const) : null,
      note: null,
      photoPath: null,
      photoUrl: null,
      parts: PARTS[name] ?? null,
    }))
    // Nothing later than now, so today never shows dinner before it happens.
    .filter((entry) => entry.eatenAt <= now)

/** Two weeks of meals ending today; one day left empty, as real logs have gaps. */
export const createMacrosMocks = (now: Date): FoodEntry[] => {
  const today = toDateKey(now)
  const past = Array.from({ length: 13 }, (_, index) => index + 1)
    .filter((daysAgo) => daysAgo !== 3)
    .flatMap((daysAgo) => {
      const dateKey = addDaysToKey(today, -daysAgo)
      return toEntries(dateKey, DAYS[daysAgo % DAYS.length] ?? [], now)
    })
  return [...toEntries(today, TODAY, now), ...past]
}
