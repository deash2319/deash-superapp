import {
  addDays,
  daysFrom,
  mondayOf,
  toDayKey,
  weekdayOf,
  weekOf,
  type DayKey,
} from './health-day.entity'

/*
 * Health keeps no data of its own. It is handed what Macros and Fitness recorded, in the types
 * below (ADR-0028), and works everything else out here.
 */

/** The meals a day is expected to have; a snack is extra. */
export const MAIN_MEALS = ['breakfast', 'lunch', 'dinner'] as const
export type MainMeal = (typeof MAIN_MEALS)[number]
export type HealthMeal = MainMeal | 'snack'

export type LoggedFood = { day: DayKey; kcal: number; proteinG: number; meal: HealthMeal }
export type LoggedBurn = { at: Date; kcal: number; name: string }

/** What the person said about a whole day: "that was everything" or "leave it out". */
export type DayAnswer = 'all' | 'out'
export type DayAnswers = Readonly<Record<DayKey, DayAnswer | undefined>>

/** One person's food and exercise, since they started, and what they said about their days. */
export type HealthLog = {
  name: string
  target: { kcal: number; proteinG: number }
  foods: readonly LoggedFood[]
  burns: readonly LoggedBurn[]
  /** Meals marked skipped. */
  skips: readonly { day: DayKey; meal: MainMeal }[]
  answers: DayAnswers
}

export type LoggedDay = {
  kcal: number
  proteinG: number
  foods: number
  /** Which meals have food, and which were marked skipped. */
  meals: readonly HealthMeal[]
  skipped: readonly MainMeal[]
  burnt: number
  workouts: string[]
}

/** A person's log by day, with what is needed to judge each day. */
export type Ledger = {
  days: ReadonlyMap<DayKey, LoggedDay>
  /** The first day with food; nothing before it is asked about. */
  first: DayKey | null
  today: DayKey
  target: HealthLog['target']
  answers: DayAnswers
}

const NOTHING: LoggedDay = {
  kcal: 0,
  proteinG: 0,
  foods: 0,
  meals: [],
  skipped: [],
  burnt: 0,
  workouts: [],
}

/** Sorts a log into days. A burn counts on the local day it ended, as Macros counts it. */
export const ledgerOf = (log: HealthLog, today: DayKey): Ledger => {
  const days = new Map<DayKey, LoggedDay>()
  const add = (day: DayKey, change: (logged: LoggedDay) => LoggedDay) =>
    days.set(day, change(days.get(day) ?? NOTHING))
  for (const food of log.foods) {
    add(food.day, (logged) => ({
      ...logged,
      kcal: logged.kcal + food.kcal,
      proteinG: logged.proteinG + food.proteinG,
      foods: logged.foods + 1,
      meals: [...logged.meals, food.meal],
    }))
  }
  for (const { day, meal } of log.skips) {
    add(day, (logged) => ({ ...logged, skipped: [...logged.skipped, meal] }))
  }
  for (const burn of log.burns) {
    add(toDayKey(burn.at), (logged) => ({
      ...logged,
      burnt: logged.burnt + burn.kcal,
      workouts: [...logged.workouts, burn.name],
    }))
  }
  const first = log.foods.reduce<DayKey | null>(
    (earliest, food) => (earliest === null || food.day < earliest ? food.day : earliest),
    null,
  )
  return { days, first, today, target: log.target, answers: log.answers }
}

export const loggedOn = (ledger: Ledger, day: DayKey) => ledger.days.get(day) ?? NOTHING

/** This many other days of the same weekday are needed to know what is usual for it. */
const DAYS_FOR_USUAL = 4

/** Usual calories for a weekday, from its other logged days; null before there are enough. */
const usualKcal = ({ days, today }: Ledger, day: DayKey) => {
  const same = [...days].filter(
    ([other, logged]) =>
      other !== day && other < today && logged.foods > 0 && weekdayOf(other) === weekdayOf(day),
  )
  if (same.length < DAYS_FOR_USUAL) return null
  return same.reduce((sum, [, logged]) => sum + logged.kcal, 0) / same.length
}

/**
 * Whether a day counts:
 * - `counted`: a finished day with food logged.
 * - `empty`: a finished day with no food. It is never counted as eating nothing.
 * - `skipped`: no food, but meals marked skipped. Not counted until the person says it was all.
 * - `low`: under half the usual calories for that weekday, or half the target while there is no
 *   usual yet. Until the person says it was all, or marks every meal without food skipped.
 * - `left-out`: the person said to leave it out.
 * - `today`, `future` and `before` (the first food logged): not judged.
 */
export type DayStatus =
  'counted' | 'empty' | 'skipped' | 'low' | 'left-out' | 'today' | 'future' | 'before'

/** Whether marks explain why a day is small: every main meal without food was skipped. */
const isExplained = ({ meals, skipped }: LoggedDay) => {
  const missing = MAIN_MEALS.filter((meal) => !meals.includes(meal))
  return missing.length > 0 && missing.every((meal) => skipped.includes(meal))
}

export const statusOf = (ledger: Ledger, day: DayKey): DayStatus => {
  if (day > ledger.today) return 'future'
  if (day === ledger.today) return 'today'
  if (ledger.first === null || day < ledger.first) return 'before'
  if (ledger.answers[day] === 'out') return 'left-out'
  const logged = loggedOn(ledger, day)
  const isAll = ledger.answers[day] === 'all'
  if (logged.foods === 0) {
    if (logged.skipped.length === 0) return 'empty'
    return isAll ? 'counted' : 'skipped'
  }
  const usual = usualKcal(ledger, day) ?? ledger.target.kcal
  if (!isAll && logged.kcal < usual / 2 && !isExplained(logged)) return 'low'
  return 'counted'
}

/** Whether a finished day still waits for the person: nothing logged, or maybe not everything. */
export const needsLook = (ledger: Ledger, day: DayKey) =>
  ['empty', 'skipped', 'low'].includes(statusOf(ledger, day))

/** Eaten, less exercise, less the target: negative is under. Null for a day that isn't counted. */
export const netOf = (ledger: Ledger, day: DayKey): number | null => {
  if (statusOf(ledger, day) !== 'counted') return null
  const { kcal, burnt } = loggedOn(ledger, day)
  return Math.round(kcal - burnt - ledger.target.kcal)
}

export type RunningDay = { day: DayKey; net: number | null; total: number }

/** The running total against target over days; a day that isn't counted leaves it as it was. */
export const runningTotal = (ledger: Ledger, days: readonly DayKey[]): RunningDay[] => {
  let total = 0
  return days.map((day) => {
    const net = netOf(ledger, day)
    total += net ?? 0
    return { day, net, total }
  })
}

export type Pace = {
  total: number
  counted: number
  /** Days in the span, counted or not. */
  of: number
  /** For each counted day, so weeks with gaps can be compared. */
  average: number
}

/** What a span of days comes to, in total and for each day that counts. */
export const paceOf = (ledger: Ledger, days: readonly DayKey[]): Pace => {
  const nets = days.map((day) => netOf(ledger, day)).filter((net) => net !== null)
  const total = nets.reduce((sum, net) => sum + net, 0)
  return {
    total,
    counted: nets.length,
    of: days.length,
    average: nets.length > 0 ? Math.round(total / nets.length) : 0,
  }
}

/** Finished days of a span the person has been logging for. */
export const finishedDays = (ledger: Ledger, days: readonly DayKey[]) =>
  days.filter((day) => !['future', 'today', 'before'].includes(statusOf(ledger, day)))

/** Full weeks needed before a lifetime average means anything. */
export const WEEKS_FOR_LIFETIME = 4

/** Average net for each weekday, over weeks with every day counted; null before four of them. */
export const usualWeek = (ledger: Ledger): number[] | null => {
  if (ledger.first === null) return null
  const weeks: number[][] = []
  for (
    let monday = mondayOf(ledger.first);
    monday < mondayOf(ledger.today);
    monday = addDays(monday, 7)
  ) {
    const nets = weekOf(monday).map((day) => netOf(ledger, day))
    if (nets.every((net) => net !== null)) weeks.push(nets)
  }
  if (weeks.length < WEEKS_FOR_LIFETIME) return null
  return Array.from({ length: 7 }, (_, weekday) =>
    Math.round(weeks.reduce((sum, week) => sum + (week[weekday] ?? 0), 0) / weeks.length),
  )
}

/** The first day of a week to ask about, oldest first; null when all is well. */
export const dayToAskAbout = (ledger: Ledger, week: readonly DayKey[]) =>
  week.find((day) => needsLook(ledger, day)) ?? null

/** Calories left today, with what exercise burnt given back, as Macros shows it. */
export const leftToday = (ledger: Ledger) => {
  const { kcal, burnt } = loggedOn(ledger, ledger.today)
  return Math.round(ledger.target.kcal - kcal + burnt)
}

/** What someone imagines for a day still to come. Nothing here is saved. */
export type DayPlan = { food?: number; hasWorkout?: boolean }

export type ProjectedDay = {
  day: DayKey
  /** Calories for the day; today can't go under what was eaten already. */
  food: number
  leastFood: number
  net: number
}

/** The days left this week as planned, starting from eating to target. */
export const projectWeek = (
  ledger: Ledger,
  plans: Readonly<Record<DayKey, DayPlan | undefined>>,
  workoutKcal: number,
): ProjectedDay[] =>
  daysFrom(ledger.today, addDays(mondayOf(ledger.today), 6)).map((day) => {
    const { kcal, burnt } = loggedOn(ledger, day)
    const plan = plans[day]
    const leastFood = Math.round(kcal)
    const food = Math.max(leastFood, plan?.food ?? Math.round(ledger.target.kcal + burnt))
    const planned = plan?.hasWorkout ? workoutKcal : 0
    return { day, food, leastFood, net: Math.round(food - burnt - planned - ledger.target.kcal) }
  })
