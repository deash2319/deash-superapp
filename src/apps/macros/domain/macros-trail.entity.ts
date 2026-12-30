import type { FoodKind } from './macros.constants'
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
    weeks.push({ monday, days: days.reverse(), total })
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

const FIRST_HOUR = 6
const HOURS = 18

/** Where a meal sits between 6 am and midnight, 0 to 1. A meal in the small hours sits at 0. */
export const timeShare = (time: Date) =>
  Math.min(1, Math.max(0, (time.getHours() + time.getMinutes() / 60 - FIRST_HOUR) / HOURS))

/** A plate's size by its calories, so its area, not its width, follows them. */
export const plateRadius = (calories: number) =>
  Math.round(Math.min(24, Math.max(11, Math.sqrt(calories) * 0.86)) * 10) / 10

/** Moves meals close in time apart, left to right, keeping them inside `width`. */
export const spreadMeals = <T extends { x: number; r: number }>(
  meals: readonly T[],
  width: number,
): T[] => {
  const gap = 5
  const placed: T[] = []
  for (const meal of meals.toSorted((a, b) => a.x - b.x)) {
    const before = placed.at(-1)
    const least = before ? before.x + before.r + gap + meal.r : meal.r + 1
    placed.push({ ...meal, x: Math.max(meal.x, least) })
  }
  let limit = width - 1
  return placed
    .reverse()
    .map((meal) => {
      const x = Math.min(meal.x, limit - meal.r)
      limit = x - meal.r - gap
      return { ...meal, x }
    })
    .reverse()
}
