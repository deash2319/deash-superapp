import 'server-only'
import type { AssistantContext, AssistantSource } from '@/lib/assistant/assistant.types'
import { getViewer } from '@/lib/auth/viewer'
import { getHubContext } from '@/lib/hub-context/hub-context.queries'
import { wallClockIn } from '@/lib/time-zone/wall-clock'
import { DEFAULT_TARGETS, MEAL_LABELS } from '../domain/macros.constants'
import type { Burn } from '../domain/macros-burn.entity'
import { addDaysToKey, formatWeekday, fromDateKey, type DateKey } from '../domain/macros-day.entity'
import type { FoodEntry } from '../domain/macros-food-entry.entity'
import type { Nutrition } from '../domain/macros-nutrition.entity'
import { summarizeDay, summarizeWeek } from '../domain/macros-summary.entity'
import { createSupabaseBurnRepository } from '../infrastructure/macros-burn.supabase-repository'
import { createSupabaseFoodEntryRepository } from '../infrastructure/macros-food-entry.supabase-repository'
import { createSupabaseTargetRepository } from '../infrastructure/macros-target.supabase-repository'

/** One person's last 7 days of food, their targets and exercise burns, as Ask sees them. */
export type MacrosLog = {
  targets: Nutrition
  usesDefaultTargets: boolean
  entries: FoodEntry[]
  burns: Burn[]
}

/** The asker's log and the other person's, each with their name; null without a partner. */
export type BothLogs = { own: MacrosLog; other: { name: string; log: MacrosLog } | null }

/**
 * Both people's last 7 days, read as the person asking so row-level security decides what the
 * assistant sees (ADR-0013: the household reads both food logs). No photos are signed: Ask
 * never sends them. Read only.
 */
const loadBoth = async (today: DateKey): Promise<BothLogs> => {
  const viewer = await getViewer()
  if (!viewer.ok) throw new Error(`macros: ask read failed: ${viewer.error}`)
  const context = viewer.value
  const entries = createSupabaseFoodEntryRepository(context)
  const targets = createSupabaseTargetRepository(context)
  const burns = createSupabaseBurnRepository(context)
  const since = addDaysToKey(today, -6)
  // A day early, as the server's midnight may come before the phone's; extra burns do no harm.
  const burnsSince = fromDateKey(addDaysToKey(since, -1))
  const logOf = async (personId: string): Promise<MacrosLog> => {
    const [listed, saved, burnt] = await Promise.all([
      entries.listForPerson(personId, since),
      targets.findForPerson(personId),
      burns.listForPerson(personId, burnsSince),
    ])
    return {
      targets: saved
        ? {
            calories: saved.calories,
            proteinG: saved.proteinG,
            carbsG: saved.carbsG,
            fatG: saved.fatG,
          }
        : { ...DEFAULT_TARGETS },
      usesDefaultTargets: !saved,
      entries: listed,
      burns: burnt,
    }
  }
  const hub = await getHubContext()
  const partner = hub?.members.find((member) => member.id !== context.userId) ?? null
  const [own, other] = await Promise.all([
    logOf(context.userId),
    partner ? logOf(partner.id) : Promise.resolve(null),
  ])
  return { own, other: partner && other ? { name: partner.name || 'Partner', log: other } : null }
}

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
  }
}

/** The last 7 days' totals, averages over logged days and days near the calorie target. */
export const summariseWeek = (log: MacrosLog, today: DateKey, timeZone: string) => {
  const week = summarizeWeek(log.entries, today, log.targets)
  return {
    targets: log.targets,
    usesDefaultTargets: log.usesDefaultTargets,
    days: week.days.map(({ dateKey, totals, logged }) => ({
      date: dateKey,
      weekday: formatWeekday(dateKey),
      logged,
      ...totals,
      burnedKcal: burnedOnDay(log.burns, dateKey, timeZone),
    })),
    daysLogged: week.daysLogged,
    averageOnLoggedDays: week.average,
    daysNearCalorieTarget: week.daysNearTarget,
  }
}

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
        'calories burnt by exercise, and each meal with its foods and their calories.',
      run: async (context) => {
        const today = todayIn(context)
        return forBoth(await loadBoth(today), (log) => summariseToday(log, today, context.timeZone))
      },
    },
    {
      id: 'macros.week',
      label: `${name}: last 7 days`,
      description:
        'Food totals for each of the last 7 days (calories, protein, carbs, fat, exercise ' +
        'burnt), days logged, averages over logged days and days near the calorie target, ' +
        'for the person asking and for the other person, each labelled with their targets.',
      run: async (context) => {
        const today = todayIn(context)
        return forBoth(await loadBoth(today), (log) => summariseWeek(log, today, context.timeZone))
      },
    },
  ],
  suggestions: ['How much protein have I had today?', 'Did I stay near my calories this week?'],
})
