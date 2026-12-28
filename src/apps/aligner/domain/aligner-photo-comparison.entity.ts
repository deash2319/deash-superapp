import { z } from 'zod'
import { PHOTO_ANGLES } from './aligner.constants'
import type { PhotoAngle, PhotoCheckin } from './aligner-photo-checkin.entity'

/** How sure a change is from the photos alone. */
export const COMPARISON_CLARITY = ['clear', 'slight', 'hard-to-tell'] as const

/** The overall read across every angle. */
export const COMPARISON_OVERALL = ['more-aligned', 'about-the-same', 'hard-to-tell'] as const

export type ComparisonClarity = (typeof COMPARISON_CLARITY)[number]
export type ComparisonOverall = (typeof COMPARISON_OVERALL)[number]

const SUMMARY_MAX = 800
const NOTE_MAX = 300
const NOTES_PER_ANGLE = 3
const PHOTO_NOTES_MAX = 3
const ALIGNMENT_MAX = 5

const note = z.string().trim().min(1).max(NOTE_MAX)

/**
 * What the AI read from two check-ins, as it is saved and shown. Observations only: the prompt
 * and the screen both keep it away from advice. A saved row is checked against this on the way
 * back, so a surprise in the database fails loudly.
 */
export const comparisonReadingSchema = z.object({
  summary: z.string().trim().min(1).max(SUMMARY_MAX),
  overall: z.enum(COMPARISON_OVERALL),
  /**
   * The main changes in how the teeth line up, read across every view together (feedback,
   * 14 Dec). Readings saved before 22 Dec have none, so it defaults to empty.
   */
  alignment: z.array(note).max(ALIGNMENT_MAX).default([]),
  angles: z
    .array(
      z.object({
        angle: z.enum(PHOTO_ANGLES),
        clarity: z.enum(COMPARISON_CLARITY),
        changes: z.array(note).min(1).max(NOTES_PER_ANGLE),
      }),
    )
    .max(PHOTO_ANGLES.length),
  photoNotes: z.array(note).max(PHOTO_NOTES_MAX),
})

export type ComparisonReading = z.output<typeof comparisonReadingSchema>

/** The model's answer before it is tidied: the same shape, with no limits on length or count. */
export type RawComparisonReading = {
  summary: string
  overall: ComparisonOverall
  alignment: readonly string[]
  angles: readonly { angle: PhotoAngle; clarity: ComparisonClarity; changes: readonly string[] }[]
  photoNotes: readonly string[]
}

/** A saved reading of two check-ins of one treatment, earlier first. */
export type PhotoComparison = {
  id: string
  treatmentId: string
  earlierCheckinId: string
  laterCheckinId: string
  reading: ComparisonReading
  createdAt: Date
}

/** The two check-ins in time order, so a pair is the same comparison whichever side was picked. */
export const orderCheckins = (first: PhotoCheckin, second: PhotoCheckin) =>
  first.takenOn <= second.takenOn
    ? { earlier: first, later: second }
    : { earlier: second, later: first }

/** The angles that have a photo in both check-ins: only those can be compared. */
export const sharedAngles = (earlier: PhotoCheckin, later: PhotoCheckin): PhotoAngle[] =>
  PHOTO_ANGLES.filter((angle) => earlier.photos[angle] !== null && later.photos[angle] !== null)

const clip = (text: string, max: number) => text.trim().slice(0, max).trim()

const clipNotes = (notes: readonly string[], count: number) =>
  notes
    .map((entry) => clip(entry, NOTE_MAX))
    .filter((entry) => entry !== '')
    .slice(0, count)

/**
 * The model's answer made safe to save: text cut to length, empty notes dropped, and each
 * compared angle once, left to right. Null when it has no summary left.
 */
export const tidyReading = (
  raw: RawComparisonReading,
  compared: readonly PhotoAngle[],
): ComparisonReading | null => {
  const summary = clip(raw.summary, SUMMARY_MAX)
  if (summary === '') return null
  const angles = PHOTO_ANGLES.filter((angle) => compared.includes(angle)).flatMap((angle) => {
    const found = raw.angles.find((entry) => entry.angle === angle)
    const changes = found ? clipNotes(found.changes, NOTES_PER_ANGLE) : []
    return found && changes.length > 0 ? [{ angle, clarity: found.clarity, changes }] : []
  })
  return {
    summary,
    overall: raw.overall,
    alignment: clipNotes(raw.alignment, ALIGNMENT_MAX),
    angles,
    photoNotes: clipNotes(raw.photoNotes, PHOTO_NOTES_MAX),
  }
}
