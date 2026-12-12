import { z } from 'zod'
import { NOTE_MAX_LENGTH, PHOTO_ANGLES } from './aligner.constants'

export type PhotoAngle = (typeof PHOTO_ANGLES)[number]

/** A week's photos. Each angle holds a storage path, or null when that photo was skipped. */
export type PhotoCheckin = {
  id: string
  treatmentId: string
  /** `YYYY-MM-DD`, the day the photos were taken. */
  takenOn: string
  note: string | null
  photos: Record<PhotoAngle, string | null>
}

export const photoNoteSchema = z
  .string()
  .trim()
  .max(NOTE_MAX_LENGTH)
  .transform((note) => note || null)

export const takenOnSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)

export const hasAnyPhoto = (photos: Record<PhotoAngle, string | null>) =>
  PHOTO_ANGLES.some((angle) => photos[angle] !== null)

/** `YYYY-MM-DD` for the date in the device's time zone. */
export const toTakenOn = (date: Date) =>
  [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((part, index) => String(part).padStart(index === 0 ? 4 : 2, '0'))
    .join('-')

/** Local midnight of a `YYYY-MM-DD` day. */
export const fromTakenOn = (takenOn: string) => new Date(`${takenOn}T00:00`)
