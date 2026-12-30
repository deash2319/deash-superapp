import { z } from 'zod'
import {
  BODY_PARTS,
  FEELINGS,
  INJURY_LEVELS,
  INJURY_SIDES,
  type BodyPart,
  type Feeling,
  type InjurySide,
  type Muscle,
} from './fitness.constants'
import { isMuscle } from './fitness-muscle.entity'

/** How one part of the body felt. A part has one feeling for both sides, or one for each side. */
export type BodyMark = { part: BodyPart; side: InjurySide; feeling: Feeling }

/**
 * A check-in: how the body felt on one day, saved only when the person says so. No marks means
 * everything felt normal; a day with no check-in has no entry at all. Private to its owner.
 */
export type BodyEntry = {
  id: string
  personId: string
  /** YYYY-MM-DD */
  feltOn: string
  marks: BodyMark[]
}

const bodyMarkSchema = z
  .object({
    part: z.enum(BODY_PARTS),
    side: z.enum(INJURY_SIDES),
    feeling: z.enum(FEELINGS),
  })
  // Joints don't get sore from training or need work.
  .refine(({ part, feeling }) => isMuscle(part) || feeling === 'hurts', { path: ['feeling'] })

const isEachPartOnce = (marks: readonly Pick<BodyMark, 'part' | 'side'>[]) =>
  marks.every(
    ({ part, side }, index) =>
      !marks.some(
        (other, at) =>
          at !== index &&
          other.part === part &&
          (other.side === side || other.side === 'both' || side === 'both'),
      ),
  )

/** A check-in to save, with the new injuries it reports. */
export const bodyCheckSchema = z.object({
  feltOn: z.iso.date(),
  marks: z.array(bodyMarkSchema).max(44).refine(isEachPartOnce),
  injuries: z
    .array(
      z.object({
        part: z.enum(BODY_PARTS),
        side: z.enum(INJURY_SIDES),
        level: z.enum(INJURY_LEVELS),
      }),
    )
    .max(44),
})
export type BodyCheck = z.infer<typeof bodyCheckSchema>

/** After this many days a check-in says nothing about today. */
export const FEELINGS_LAST_DAYS = 3

/** Whole days from one YYYY-MM-DD to another. */
export const daysBetween = (from: string, to: string) =>
  Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000)

/**
 * The latest check-in, if it is recent enough to plan by, and how many days ago it was. The server's
 * day can be one behind the phone's, so an entry dated tomorrow counts as today's.
 */
export const usableFeelings = (
  entries: readonly BodyEntry[],
  today: string,
): { entry: BodyEntry; daysAgo: number } | null => {
  const latest = entries
    .filter((entry) => daysBetween(entry.feltOn, today) >= -1)
    .toSorted((a, b) => b.feltOn.localeCompare(a.feltOn))[0]
  if (!latest) return null
  const daysAgo = Math.max(0, daysBetween(latest.feltOn, today))
  return daysAgo <= FEELINGS_LAST_DAYS ? { entry: latest, daysAgo } : null
}

/** Muscles the latest usable check-in calls too sore: a lift for them keeps last time's weight. */
export const tooSoreMuscles = (entries: readonly BodyEntry[], today: string): ReadonlySet<Muscle> =>
  new Set(
    (usableFeelings(entries, today)?.entry.marks ?? [])
      .filter((mark) => mark.feeling === 'too_sore')
      .map((mark) => mark.part)
      .filter(isMuscle),
  )
