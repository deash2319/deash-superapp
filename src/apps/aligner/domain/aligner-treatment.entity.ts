import { z } from 'zod'
import { addDays, daysBetween } from './aligner-day.entity'

/** One person's course of aligners. Was `settings` in the old app. */
export type Treatment = {
  id: string
  wearerId: string
  startedAt: Date
  trayStartedAt: Date
  totalTrays: number
  currentTray: number
  daysPerTray: number
  extraDays: number
  goalHours: number
}

export type TreatmentSettings = Omit<Treatment, 'id' | 'wearerId'>

const whole = (min: number) => z.number().int().min(min)

export const treatmentSettingsSchema = z
  .object({
    startedAt: z.date(),
    trayStartedAt: z.date(),
    totalTrays: whole(1),
    currentTray: whole(1),
    daysPerTray: whole(1),
    extraDays: whole(0),
    goalHours: z.number().positive().max(24),
  })
  .refine(({ currentTray, totalTrays }) => currentTray <= totalTrays, {
    message: 'The current tray cannot be past the total.',
    path: ['currentTray'],
  })

/** Where the wearer is with the tray they have in now. */
export const trayInfo = (treatment: Treatment, now: Date) => {
  const plannedDays = treatment.daysPerTray + treatment.extraDays
  return {
    day: Math.max(1, daysBetween(treatment.trayStartedAt, now) + 1),
    plannedDays,
    nextChange: addDays(treatment.trayStartedAt, plannedDays),
  }
}

/** Trays finished so far, and that as a whole percentage of the treatment. */
export const treatmentProgress = ({ currentTray, totalTrays }: Treatment) => {
  const traysDone = currentTray - 1
  return { traysDone, percent: Math.round((traysDone / totalTrays) * 100) }
}

/** Week 1 starts on the day the treatment started. */
export const weekOfTreatment = (treatment: Pick<Treatment, 'startedAt'>, date: Date) =>
  Math.max(1, Math.floor(daysBetween(treatment.startedAt, date) / 7) + 1)

/** The next tray, worn from now; the last tray stays the last. */
export const advanceTray = (treatment: Treatment, now: Date): Treatment => ({
  ...treatment,
  currentTray: Math.min(treatment.totalTrays, treatment.currentTray + 1),
  trayStartedAt: now,
  extraDays: 0,
})

/** How long "Keep 1 more week" keeps the tray in use. */
export const EXTEND_TRAY_DAYS = 7

/** More days on the tray in use, a week unless told otherwise. */
export const extendTray = (treatment: Treatment, days = EXTEND_TRAY_DAYS): Treatment => ({
  ...treatment,
  extraDays: treatment.extraDays + days,
})

/** Adds or removes trays, but never below the tray in use. */
export const resizeTreatment = (treatment: Treatment, by: number): Treatment => ({
  ...treatment,
  totalTrays: Math.max(treatment.currentTray, treatment.totalTrays + by),
})
