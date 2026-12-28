import { z } from 'zod'
import {
  BODY_AREAS,
  INJURY_LEVELS,
  INJURY_SIDES,
  NOTE_MAX_LENGTH,
  type BodyArea,
  type InjuryLevel,
  type InjurySide,
} from './fitness.constants'
import type { Exercise } from './fitness-exercise.entity'

/** An injury the person records themselves, so routines and advice can work around it. */
export type Injury = {
  id: string
  personId: string
  area: BodyArea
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
    area: z.enum(BODY_AREAS),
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

/**
 * How the person's current injuries limit one exercise: `avoid` wins over `careful`, and null
 * means no injury touches the areas it loads.
 */
export const injuryLimitFor = (
  exercise: Pick<Exercise, 'loadedAreas'>,
  injuries: readonly Injury[],
): { level: InjuryLevel; areas: BodyArea[] } | null => {
  const touching = injuries.filter(
    (injury) => isActiveInjury(injury) && exercise.loadedAreas.includes(injury.area),
  )
  if (touching.length === 0) return null
  const level = touching.some((injury) => injury.level === 'avoid') ? 'avoid' : 'careful'
  const areas = [...new Set(touching.filter((i) => i.level === level).map((i) => i.area))]
  return { level, areas }
}
