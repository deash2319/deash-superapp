import { z } from 'zod'
import { PHOTO_ANGLES } from '../domain/aligner.constants'
import type { OutBreak } from '../domain/aligner-out-break.entity'
import type { PhotoCheckin } from '../domain/aligner-photo-checkin.entity'
import {
  comparisonReadingSchema,
  type PhotoComparison,
} from '../domain/aligner-photo-comparison.entity'
import type { TrayChange } from '../domain/aligner-tray-change.entity'
import type { Treatment } from '../domain/aligner-treatment.entity'

// Rows come back as snake_case JSON from the database; the app works in camelCase with real
// Dates. Each row is checked with zod first, so a surprise in the data fails loudly here.

const when = z.coerce.date()

export const TREATMENT_COLUMNS =
  'id, wearer_id, started_at, tray_started_at, total_trays, current_tray, days_per_tray, extra_days, goal_hours'

const treatmentRowSchema = z.object({
  id: z.string(),
  wearer_id: z.string(),
  started_at: when,
  tray_started_at: when,
  total_trays: z.number().int(),
  current_tray: z.number().int(),
  days_per_tray: z.number().int(),
  extra_days: z.number().int(),
  // numeric(4, 1) can arrive as a string, depending on the driver.
  goal_hours: z.coerce.number(),
})

export const toTreatment = (row: unknown): Treatment => {
  const r = treatmentRowSchema.parse(row)
  return {
    id: r.id,
    wearerId: r.wearer_id,
    startedAt: r.started_at,
    trayStartedAt: r.tray_started_at,
    totalTrays: r.total_trays,
    currentTray: r.current_tray,
    daysPerTray: r.days_per_tray,
    extraDays: r.extra_days,
    goalHours: r.goal_hours,
  }
}

export const toTreatmentRow = (treatment: Treatment, householdId: string) => ({
  id: treatment.id,
  household_id: householdId,
  wearer_id: treatment.wearerId,
  started_at: treatment.startedAt.toISOString(),
  tray_started_at: treatment.trayStartedAt.toISOString(),
  total_trays: treatment.totalTrays,
  current_tray: treatment.currentTray,
  days_per_tray: treatment.daysPerTray,
  extra_days: treatment.extraDays,
  goal_hours: treatment.goalHours,
})

export const TRAY_CHANGE_COLUMNS = 'id, treatment_id, tray, started_at'

const trayChangeRowSchema = z.object({
  id: z.string(),
  treatment_id: z.string(),
  tray: z.number().int(),
  started_at: when,
})

export const toTrayChange = (row: unknown): TrayChange => {
  const r = trayChangeRowSchema.parse(row)
  return { id: r.id, treatmentId: r.treatment_id, tray: r.tray, startedAt: r.started_at }
}

export const toTrayChangeRow = (change: TrayChange, householdId: string) => ({
  id: change.id,
  household_id: householdId,
  treatment_id: change.treatmentId,
  tray: change.tray,
  started_at: change.startedAt.toISOString(),
})

export const OUT_BREAK_COLUMNS = 'id, treatment_id, started_at, ended_at'

const outBreakRowSchema = z.object({
  id: z.string(),
  treatment_id: z.string(),
  started_at: when,
  ended_at: when.nullable(),
})

export const toOutBreak = (row: unknown): OutBreak => {
  const r = outBreakRowSchema.parse(row)
  return { id: r.id, treatmentId: r.treatment_id, startedAt: r.started_at, endedAt: r.ended_at }
}

export const toOutBreakRow = (outBreak: OutBreak, householdId: string) => ({
  id: outBreak.id,
  household_id: householdId,
  treatment_id: outBreak.treatmentId,
  started_at: outBreak.startedAt.toISOString(),
  ended_at: outBreak.endedAt?.toISOString() ?? null,
})

/**
 * Photo paths in the bucket start with the household's folder, which the bucket's policy checks.
 * The app's own paths leave it out, so the same check-in works on memory and on Supabase.
 */
export const toStoragePath = (householdId: string, path: string) => `${householdId}/${path}`

export const fromStoragePath = (householdId: string, path: string) =>
  path.startsWith(`${householdId}/`) ? path.slice(householdId.length + 1) : path

export const PHOTO_CHECKIN_COLUMNS =
  'id, treatment_id, taken_on, note, left_path, front_path, right_path'

const photoCheckinRowSchema = z.object({
  id: z.string(),
  treatment_id: z.string(),
  taken_on: z.string(),
  note: z.string().nullable(),
  left_path: z.string().nullable(),
  front_path: z.string().nullable(),
  right_path: z.string().nullable(),
})

const PATH_COLUMNS = { left: 'left_path', front: 'front_path', right: 'right_path' } as const

export const toPhotoCheckin = (row: unknown, householdId: string): PhotoCheckin => {
  const r = photoCheckinRowSchema.parse(row)
  const photos = Object.fromEntries(
    PHOTO_ANGLES.map((angle) => {
      const path = r[PATH_COLUMNS[angle]]
      return [angle, path === null ? null : fromStoragePath(householdId, path)]
    }),
  ) as PhotoCheckin['photos']
  return { id: r.id, treatmentId: r.treatment_id, takenOn: r.taken_on, note: r.note, photos }
}

export const toPhotoCheckinRow = (checkin: PhotoCheckin, householdId: string) => {
  const path = (angle: (typeof PHOTO_ANGLES)[number]) => {
    const value = checkin.photos[angle]
    return value === null ? null : toStoragePath(householdId, value)
  }
  return {
    id: checkin.id,
    household_id: householdId,
    treatment_id: checkin.treatmentId,
    taken_on: checkin.takenOn,
    note: checkin.note,
    left_path: path('left'),
    front_path: path('front'),
    right_path: path('right'),
  }
}

/** What a soft delete writes (ADR-0003): the row stays, marked deleted, with who and when. */
export const softDeleteColumns = (userId: string, now: Date) => ({
  is_deleted: true,
  deleted_at: now.toISOString(),
  deleted_by: userId,
})

export const PHOTO_COMPARISON_COLUMNS =
  'id, treatment_id, earlier_checkin_id, later_checkin_id, reading, created_at'

const photoComparisonRowSchema = z.object({
  id: z.string(),
  treatment_id: z.string(),
  earlier_checkin_id: z.string(),
  later_checkin_id: z.string(),
  reading: comparisonReadingSchema,
  created_at: when,
})

export const toPhotoComparison = (row: unknown): PhotoComparison => {
  const r = photoComparisonRowSchema.parse(row)
  return {
    id: r.id,
    treatmentId: r.treatment_id,
    earlierCheckinId: r.earlier_checkin_id,
    laterCheckinId: r.later_checkin_id,
    reading: r.reading,
    createdAt: r.created_at,
  }
}

export const toPhotoComparisonRow = (comparison: PhotoComparison, householdId: string) => ({
  id: comparison.id,
  household_id: householdId,
  treatment_id: comparison.treatmentId,
  earlier_checkin_id: comparison.earlierCheckinId,
  later_checkin_id: comparison.laterCheckinId,
  reading: comparison.reading,
  created_at: comparison.createdAt.toISOString(),
})
