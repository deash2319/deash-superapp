import 'server-only'
import type { AssistantContext, AssistantSource } from '@/lib/assistant/assistant.types'
import { wallClockIn } from '@/lib/time-zone/wall-clock'
import { MEAL_LABELS } from '../domain/macros.constants'
import type { Burn } from '../domain/macros-burn.entity'
import { formatWeekday, type DateKey } from '../domain/macros-day.entity'
import { skippedOn } from '../domain/macros-day-mark.entity'
import { summarizeDay, summarizeWeek } from '../domain/macros-summary.entity'
import { loadBothLogs, type BothLogs, type MacrosLog } from './macros-logs.queries'

/**
 * One summary for each person: `asker` is the person asking; `otherPerson` is the other
 * household member's food log with their name, or null when there is nobody else.
 */
export const forBoth = <T>({ own, other }: BothLogs, summarise: (log: MacrosLog) => T) => ({
  asker: summarise(own),
  otherPerson: other ? { name: other.name, ...summarise(other.log) } : null,
})

/** The asker's day, `YYYY-MM-DD`, in their time zone. */
export const todayIn = ({ now, timeZone }: Pick<AssistantContext, 'now' | 'timeZone'>) =>
  wallClockIn(timeZone, now).slice(0, 10)

/** Calories burnt by exercise on a day in the asker's time zone. */
export const burnedOnDay = (burns: readonly Burn[], day: DateKey, timeZone: string) =>
  burns
    .filter((burn) => wallClockIn(timeZone, burn.burnedAt).slice(0, 10) === day)
    .reduce((total, burn) => total + burn.kcal, 0)

/** Today's food by meal, the totals against the targets, and exercise burnt. No photos or ids. */
export const summariseToday = (log: MacrosLog, today: DateKey, timeZone: string) => {
  const day = summarizeDay(log.entries, today, log.targets)
  return {
    date: today,
    targets: log.targets,
    usesDefaultTargets: log.usesDefaultTargets,
    eaten: day.totals,
    caloriesLeft: day.caloriesLeft,
    burnedKcal: burnedOnDay(log.burns, today, timeZone),
    meals: day.meals.map(({ meal, entries, calories }) => ({
      meal: MEAL_LABELS[meal],
      calories,
      foods: entries.map((entry) => ({
        name: entry.name,
        calories: entry.nutrition.calories,
        proteinG: entry.nutrition.proteinG,
      })),
    })),
    skippedMeals: skippedOn(log.marks, today).map((meal) => MEAL_LABELS[meal]),
  }
}

/** The last 7 days' totals, averages over the days not left out, and days near the target. */
export const summariseWeek = (log: MacrosLog, today: DateKey, timeZone: string) => {
  const week = summarizeWeek(log.entries, today, log.targets, log.marks)
  return {
    targets: log.targets,
    usesDefaultTargets: log.usesDefaultTargets,
    days: week.days.map(({ dateKey, totals, logged, isLeftOut }) => ({
      date: dateKey,
      weekday: formatWeekday(dateKey),
      logged,
      isLeftOut,
      ...totals,
      burnedKcal: burnedOnDay(log.burns, dateKey, timeZone),
    })),
    daysLogged: week.daysLogged,
    daysCounted: week.daysCounted,
    averageOnCountedDays: week.average,
    daysNearCalorieTarget: week.daysNearTarget,
  }
}

export type { BothLogs, MacrosLog } from './macros-logs.queries'

type AppNames = { slug: string; name: string }

/** What the Our Hub assistant may read from Macros: both people's food logs, labelled. */
export const createMacrosAssistantSource = ({ slug, name }: AppNames): AssistantSource => ({
  slug,
  name,
  reads: [
    {
      id: 'macros.today',
      label: `${name}: today`,
      description:
        "Today's food log for the person asking and for the other person in the household, " +
        'each labelled: daily targets, calories, protein, carbs and fat eaten, calories left, ' +
        'calories burnt by exercise, and each meal with its foods and their calories, and meals skipped.',
      run: async (context) => {
        const today = todayIn(context)
        return forBoth(await loadBothLogs(today), (log) =>
          summariseToday(log, today, context.timeZone),
        )
      },
    },
    {
      id: 'macros.week',
      label: `${name}: last 7 days`,
      description:
        'Food totals for each of the last 7 days (calories, protein, carbs, fat, exercise ' +
        'burnt), days logged, days left out, averages over the days counted and days near the target, ' +
        'for the person asking and for the other person, each labelled with their targets.',
      run: async (context) => {
        const today = todayIn(context)
        return forBoth(await loadBothLogs(today), (log) =>
          summariseWeek(log, today, context.timeZone),
        )
      },
    },
  ],
  suggestions: ['How much protein have I had today?', 'Did I stay near my calories this week?'],
})
