/**
 * Sample data the app runs on in the browser while the screens are reviewed. It stands in for
 * the database, so it lives with the other outside-world code.
 */
import type { Meal } from '../domain/macros.constants'
import { addDaysToKey, toDateKey } from '../domain/macros-day.entity'
import type { FoodEntry } from '../domain/macros-food-entry.entity'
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
