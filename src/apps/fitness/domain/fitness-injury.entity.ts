import { z } from 'zod'
import {
  INJURY_AREA_LABELS,
  INJURY_AREAS,
  INJURY_LEVELS,
  INJURY_SIDES,
  NOTE_MAX_LENGTH,
  type InjuryArea,
  type InjuryLevel,
  type InjurySide,
} from './fitness.constants'
import type { Exercise } from './fitness-exercise.entity'
import { areasLoadedBy } from './fitness-muscle.entity'

/** An injury the person records themselves, so routines and advice can work around it. */
export type Injury = {
  id: string
  personId: string
  area: InjuryArea
  side: InjurySide
  level: InjuryLevel
  note: string
  /** YYYY-MM-DD */
  startedOn: string
  /** YYYY-MM-DD once it no longer limits training; null while it does. */
  healedOn: string | null
}

export const injuryDraftSchema = z
  .object({
    area: z.enum(INJURY_AREAS),
    side: z.enum(INJURY_SIDES),
    level: z.enum(INJURY_LEVELS),
    note: z.string().trim().max(NOTE_MAX_LENGTH),
    startedOn: z.iso.date(),
    healedOn: z.iso.date().nullable(),
  })
  .refine(({ startedOn, healedOn }) => healedOn === null || healedOn >= startedOn, {
    message: 'Healed needs to be on or after the day it started.',
    path: ['healedOn'],
  })

export type InjuryDraft = z.infer<typeof injuryDraftSchema>

export const isActiveInjury = (injury: Injury) => injury.healedOn === null

/** True when the injury had started and not yet healed on a day (YYYY-MM-DD). */
export const isOpenOn = ({ startedOn, healedOn }: Injury, day: string) =>
  startedOn <= day && (healedOn === null || healedOn > day)

/** "Left shoulder", or "Lower back (both sides)". */
export const injuryName = ({ area, side }: Pick<Injury, 'area' | 'side'>) => {
  const name = INJURY_AREA_LABELS[area]
  if (side === 'both') return `${name} (both sides)`
  return `${side === 'left' ? 'Left' : 'Right'} ${name.toLowerCase()}`
}

/**
 * How the person's current injuries limit one exercise: `avoid` wins over `careful`, and null
 * means no injury touches the areas it loads.
 */
export const injuryLimitFor = (
  exercise: Pick<Exercise, 'loadedAreas'> & Partial<Pick<Exercise, 'libraryKey' | 'muscleGroup'>>,
  injuries: readonly Injury[],
): { level: InjuryLevel; areas: InjuryArea[] } | null => {
  const loaded = areasLoadedBy(exercise)
  const touching = injuries.filter(
    (injury) => isActiveInjury(injury) && loaded.includes(injury.area),
  )
  if (touching.length === 0) return null
  const level = touching.some((injury) => injury.level === 'avoid') ? 'avoid' : 'careful'
  const areas = [...new Set(touching.filter((i) => i.level === level).map((i) => i.area))]
  return { level, areas }
}
