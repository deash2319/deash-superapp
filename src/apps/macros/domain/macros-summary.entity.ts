import { MEALS, type Meal } from './macros.constants'
import { weekEndingOn, type DateKey } from './macros-day.entity'
import { answerOn, type DayMark } from './macros-day-mark.entity'
import { byNewest, type FoodEntry } from './macros-food-entry.entity'
import { sumNutrition, type Nutrition } from './macros-nutrition.entity'

export type MacroKey = 'proteinG' | 'carbsG' | 'fatG'

export type DaySummary = {
  dateKey: DateKey
  totals: Nutrition
  /** Calories left before the target; negative once over. */
  caloriesLeft: number
  /** How far each total is towards its target, 0 to 100 and beyond. */
  percent: Record<'calories' | MacroKey, number>
  /** Meals in the day's order, only those with food, each newest first. */
  meals: { meal: Meal; entries: FoodEntry[]; calories: number }[]
}

const percentOf = (value: number, target: number) =>
  target > 0 ? Math.round((value / target) * 100) : 0

/** Everything the Today screen shows about one day. */
export const summarizeDay = (
  entries: readonly FoodEntry[],
  dateKey: DateKey,
  targets: Nutrition,
): DaySummary => {
  const day = entries.filter((entry) => entry.eatenOn === dateKey).toSorted(byNewest)
  const totals = sumNutrition(day.map((entry) => entry.nutrition))
  const meals = MEALS.map((meal) => {
    const inMeal = day.filter((entry) => entry.meal === meal)
    return {
      meal,
      entries: inMeal,
      calories: sumNutrition(inMeal.map((e) => e.nutrition)).calories,
    }
  }).filter((group) => group.entries.length > 0)
  return {
    dateKey,
    totals,
    caloriesLeft: targets.calories - totals.calories,
    percent: {
      calories: percentOf(totals.calories, targets.calories),
      proteinG: percentOf(totals.proteinG, targets.proteinG),
      carbsG: percentOf(totals.carbsG, targets.carbsG),
      fatG: percentOf(totals.fatG, targets.fatG),
    },
    meals,
  }
}

export type WeekSummary = {
  days: { dateKey: DateKey; totals: Nutrition; logged: boolean; isLeftOut: boolean }[]
  daysLogged: number
  /** Logged days the person didn't leave out. */
  daysCounted: number
  /** Averages over the days counted, so a missed or half-logged day does not drag them down. */
  average: Nutrition
  /** Counted days that stayed within 10% of the calorie target either way. */
  daysNearTarget: number
}

/** A day within this share of the calorie target counts as on target. */
const NEAR_TARGET = 0.1

/** The seven days ending on `lastKey`, for the Week screen. */
export const summarizeWeek = (
  entries: readonly FoodEntry[],
  lastKey: DateKey,
  targets: Nutrition,
  marks: readonly DayMark[],
): WeekSummary => {
  const days = weekEndingOn(lastKey).map((dateKey) => {
    const day = entries.filter((entry) => entry.eatenOn === dateKey)
    return {
      dateKey,
      totals: sumNutrition(day.map((entry) => entry.nutrition)),
      logged: day.length > 0,
      isLeftOut: answerOn(marks, dateKey) === 'out',
    }
  })
  const counted = days.filter((day) => day.logged && !day.isLeftOut)
  const total = sumNutrition(counted.map((day) => day.totals))
  const count = Math.max(counted.length, 1)
  return {
    days,
    daysLogged: days.filter((day) => day.logged).length,
    daysCounted: counted.length,
    average: {
      calories: Math.round(total.calories / count),
      proteinG: Math.round(total.proteinG / count),
      carbsG: Math.round(total.carbsG / count),
      fatG: Math.round(total.fatG / count),
    },
    daysNearTarget: counted.filter(
      (day) => Math.abs(day.totals.calories - targets.calories) <= targets.calories * NEAR_TARGET,
    ).length,
  }
}
