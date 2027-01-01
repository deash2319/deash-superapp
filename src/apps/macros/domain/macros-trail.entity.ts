import { MEALS, type FoodKind, type Meal } from './macros.constants'
import { addDaysToKey, fromDateKey, type DateKey } from './macros-day.entity'
import { sumNutrition } from './macros-nutrition.entity'
import type { FoodEntry } from './macros-food-entry.entity'

/** One day of the trail, with its meals in the order they were eaten. */
export type TrailDay = {
  dateKey: DateKey
  entries: FoodEntry[]
  calories: number
  proteinG: number
  /** The week's running total against target before and after this day. */
  from: number
  to: number
  /** False when the day isn't counted, so the total passes it unchanged. */
  isCounted: boolean
}

export type TrailWeek = {
  monday: DateKey
  /** Newest first. */
  days: TrailDay[]
  total: number
  /** Days counted, and what each comes to on average. */
  counted: number
  average: number
}

const mondayOf = (key: DateKey) => addDaysToKey(key, -((fromDateKey(key).getDay() + 6) % 7))

/**
 * Weeks from `since` to today, newest first. What a day comes to against target is asked of
 * `netOf`, because the rules for which days count are not Macros' own (null: not counted).
 */
export const trailWeeks = ({
  entries,
  since,
  today,
  netOf,
}: {
  entries: readonly FoodEntry[]
  since: DateKey
  today: DateKey
  netOf: (day: DateKey) => number | null
}): TrailWeek[] => {
  const byDay = Map.groupBy(entries, (entry) => entry.eatenOn)
  const weeks: TrailWeek[] = []
  for (let monday = mondayOf(since); monday <= today; monday = addDaysToKey(monday, 7)) {
    let total = 0
    const days: TrailDay[] = []
    for (let index = 0; index < 7; index += 1) {
      const dateKey = addDaysToKey(monday, index)
      if (dateKey > today) break
      const eaten = (byDay.get(dateKey) ?? []).toSorted(
        (a, b) => a.eatenAt.getTime() - b.eatenAt.getTime(),
      )
      const { calories, proteinG } = sumNutrition(eaten.map((entry) => entry.nutrition))
      const net = netOf(dateKey)
      const from = total
      total += net ?? 0
      days.push({
        dateKey,
        entries: eaten,
        calories,
        proteinG,
        from,
        to: total,
        isCounted: net !== null,
      })
    }
    const counted = days.filter((day) => day.isCounted).length
    weeks.push({
      monday,
      days: days.reverse(),
      total,
      counted,
      average: counted > 0 ? Math.round(total / counted) : 0,
    })
  }
  return weeks.reverse()
}

export type TrailFilter = { search: string; kind: FoodKind | null }

/** Whether a food matches what is searched for; everything does when nothing is. */
export const matchesTrail = (entry: FoodEntry, { search, kind }: TrailFilter) => {
  const words = search.trim().toLowerCase()
  const isNamed =
    words === '' ||
    entry.name.toLowerCase().includes(words) ||
    (entry.parts ?? []).some((part) => part.name.toLowerCase().includes(words))
  return isNamed && (kind === null || (entry.parts ?? []).some((part) => part.kind === kind))
}

/** A plate's size by its calories, so its area, not its width, follows them. */
export const plateRadius = (calories: number) =>
  Math.round(Math.min(24, Math.max(11, Math.sqrt(calories) * 0.86)) * 10) / 10

/** Between two foods of a meal, and between them and the edge of their column. */
const FOOD_GAP = 5
const COLUMN_EDGE = 3

/** A drawing of radius `r` that reaches `reach` radii to its right (more with a glass beside it). */
type Drawn = { meal: Meal; r: number; reach: number }

/**
 * Puts foods in four columns of the same width: breakfast, lunch, dinner, snacks. Foods of one meal
 * stand side by side in the order given, in the middle of their column, and get smaller together
 * when there are too many for it.
 */
export const placeMeals = <T extends Drawn>(foods: readonly T[], width: number) => {
  const column = width / MEALS.length
  const nextIn = new Map<Meal, { x: number; scale: number }>()
  for (const [index, meal] of MEALS.entries()) {
    const same = foods.filter((food) => food.meal === meal)
    const needed =
      same.reduce((sum, { r, reach }) => sum + r * (1 + reach), 0) + FOOD_GAP * (same.length - 1)
    const scale = Math.min(1, (column - 2 * COLUMN_EDGE) / Math.max(1, needed))
    nextIn.set(meal, { x: (index + 0.5) * column - (needed * scale) / 2, scale })
  }
  return foods.map((food) => {
    const { x: left, scale } = nextIn.get(food.meal) ?? { x: 0, scale: 1 }
    const r = food.r * scale
    nextIn.set(food.meal, { x: left + r * (1 + food.reach) + FOOD_GAP * scale, scale })
    return { ...food, r, x: left + r }
  })
}
