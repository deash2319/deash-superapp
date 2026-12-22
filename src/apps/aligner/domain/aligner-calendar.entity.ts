import { CLOSE_TO_GOAL_HOURS, TRAY_COLOURS, type DAY_FACES } from './aligner.constants'
import { addDays, isSameDay, minutesBetween, startOfDay, toDateKey } from './aligner-day.entity'
import type { OutBreak } from './aligner-out-break.entity'
import { trayOnDay, type TrayChange } from './aligner-tray-change.entity'
import type { Treatment } from './aligner-treatment.entity'
import { wearDay } from './aligner-wear-day.entity'

export type DayFace = (typeof DAY_FACES)[number]
export type WearRating = Extract<DayFace, 'goal' | 'close' | 'short'>
export type TrayColour = (typeof TRAY_COLOURS)[number]

/** What every calendar rule reads; the screens already hold all of it. */
export type CalendarInput = {
  treatment: Treatment
  breaks: readonly OutBreak[]
  trayChanges: readonly TrayChange[]
  now: Date
}

export type CalendarDay = {
  date: Date
  face: DayFace
  /** Null outside the treatment. */
  tray: number | null
  wornMinutes: number
}

const DAYS_IN_WEEK = 7

const closeFromHours = (goalHours: number) => Math.max(0, goalHours - CLOSE_TO_GOAL_HOURS)

/** How a finished day went against the goal; reaching it exactly counts as met. */
export const rateWear = (wornMinutes: number, goalHours: number): WearRating => {
  if (wornMinutes >= goalHours * 60) return 'goal'
  return wornMinutes >= closeFromHours(goalHours) * 60 ? 'close' : 'short'
}

/** The words for each rating, which follow the goal in Settings: `<20h`, `20-22h`, `>22h`. */
export const ratingLabels = (goalHours: number): Record<WearRating, string> => {
  const closeFrom = closeFromHours(goalHours)
  return { short: `<${closeFrom}h`, close: `${closeFrom}-${goalHours}h`, goal: `>${goalHours}h` }
}

/** Tray 1 gets the first colour; after the last they start again. */
export const trayColour = (tray: number): TrayColour =>
  TRAY_COLOURS[(tray - 1) % TRAY_COLOURS.length] ?? TRAY_COLOURS[0]

const isRated = ({ face }: CalendarDay) => face === 'goal' || face === 'close' || face === 'short'

/** One day as the calendar shows it: its face, the tray worn and the time worn. */
export const calendarDay = (input: CalendarInput, day: Date): CalendarDay => {
  const { treatment, breaks, trayChanges, now } = input
  const date = startOfDay(day)
  if (date < startOfDay(treatment.startedAt) || date > now) {
    return { date, face: 'outside', tray: null, wornMinutes: 0 }
  }
  const { wornMinutes, outMinutes } = wearDay({
    day: date,
    treatmentStartedAt: treatment.startedAt,
    breaks,
    now,
  })
  const faceOf = (): DayFace => {
    if (isSameDay(date, now)) return 'today'
    if (isSameDay(date, treatment.startedAt)) return 'partial'
    return outMinutes === 0 ? 'unlogged' : rateWear(wornMinutes, treatment.goalHours)
  }
  return { date, face: faceOf(), tray: trayOnDay(treatment, trayChanges, date, now), wornMinutes }
}

/** Days since Monday, which starts the week. */
const mondayOffset = (date: Date) => (date.getDay() + 6) % DAYS_IN_WEEK

/** The month's days, after a null for each weekday before the 1st, so rows start on Monday. */
export const calendarMonth = (input: CalendarInput, month: Date): (CalendarDay | null)[] => {
  const first = new Date(month.getFullYear(), month.getMonth(), 1)
  const dayCount = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate()
  return [
    ...Array.from({ length: mondayOffset(first) }, () => null),
    ...Array.from({ length: dayCount }, (_, index) => calendarDay(input, addDays(first, index))),
  ]
}

/** Monday to Sunday of the week holding `day`, which is today when left out. */
export const calendarWeek = (input: CalendarInput, day: Date = input.now): CalendarDay[] => {
  const monday = addDays(startOfDay(day), -mondayOffset(day))
  return Array.from({ length: DAYS_IN_WEEK }, (_, index) =>
    calendarDay(input, addDays(monday, index)),
  )
}

/** Days on goal out of the days with a rating. */
export const goalCount = (days: readonly (CalendarDay | null)[]) => {
  const rated = days.filter((day) => day !== null).filter(isRated)
  return { onGoal: rated.filter(({ face }) => face === 'goal').length, rated: rated.length }
}

export type TrayRecap = {
  tray: number
  /** Its first finished day, to open the calendar on that tray. */
  firstDay: Date
  daysWorn: number
  daysOnGoal: number
  /** Null when none of its days has a rating yet. */
  averageMinutes: number | null
}

/**
 * How each tray went, newest first, from finished days only. Every day counts as worn; the
 * average and the days on goal leave out the part day at the start and days with nothing logged.
 */
export const trayRecaps = (input: CalendarInput): TrayRecap[] => {
  const today = startOfDay(input.now)
  const first = startOfDay(input.treatment.startedAt)
  const byTray = new Map<number, CalendarDay[]>()
  for (let date = first; date < today; date = addDays(date, 1)) {
    const day = calendarDay(input, date)
    if (day.tray !== null) byTray.set(day.tray, [...(byTray.get(day.tray) ?? []), day])
  }
  return [...byTray]
    .map(([tray, days]) => {
      const { onGoal, rated } = goalCount(days)
      const worn = days.filter(isRated).reduce((sum, day) => sum + day.wornMinutes, 0)
      return {
        tray,
        firstDay: days[0]?.date ?? today,
        daysWorn: days.length,
        daysOnGoal: onGoal,
        averageMinutes: rated === 0 ? null : Math.round(worn / rated),
      }
    })
    .toSorted((a, b) => b.tray - a.tray)
}

/** The day in `?day=YYYY-MM-DD`, or null if it is not a day of the treatment so far. */
export const dayFromKey = (key: string | undefined, treatment: Treatment, now: Date) => {
  if (!key) return null
  const date = new Date(`${key}T00:00`)
  // Comparing back catches days that don't exist, such as 31 February.
  if (Number.isNaN(date.getTime()) || toDateKey(date) !== key) return null
  return date < startOfDay(treatment.startedAt) || date > now ? null : date
}

type TimeOutLeftInput = Pick<CalendarInput, 'treatment' | 'breaks' | 'now'>

/**
 * Minutes the aligners can still be out today and meet the goal; below zero once it is missed.
 * Null on the day treatment started, which is too short to meet it.
 */
export const timeOutLeft = ({ treatment, breaks, now }: TimeOutLeftInput) => {
  if (isSameDay(now, treatment.startedAt)) return null
  const { wornMinutes } = wearDay({
    day: now,
    treatmentStartedAt: treatment.startedAt,
    breaks,
    now,
  })
  // Not `outMinutes`: it counts overlapping entries twice.
  const outMinutes = Math.max(0, minutesBetween(startOfDay(now), now) - wornMinutes)
  return Math.round((24 - treatment.goalHours) * 60) - outMinutes
}
