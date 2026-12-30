import { z } from 'zod'
import { MAX_REPS_FOR_MAX } from './fitness.constants'

/** The heaviest weight lifted for a number of reps, usually three, on the day it was tested. */
export type RepMax = {
  id: string
  personId: string
  exerciseId: string
  reps: number
  weightKg: number
  /** YYYY-MM-DD */
  testedOn: string
}

export const repMaxDraftSchema = z.object({
  exerciseId: z.string().min(1),
  reps: z.number().int().min(1).max(MAX_REPS_FOR_MAX),
  weightKg: z.number().positive().max(500),
  testedOn: z.iso.date(),
})

export type RepMaxDraft = z.infer<typeof repMaxDraftSchema>

/**
 * Estimated one-rep max by the Epley formula, which is close for low reps: a 3-rep max of 100 kg
 * gives 110 kg.
 */
export const estimateOneRepMax = ({ reps, weightKg }: Pick<RepMax, 'reps' | 'weightKg'>) =>
  reps === 1 ? weightKg : weightKg * (1 + reps / 30)

/** About the weight for three reps a set shows; a set of three is itself. */
export const estimateThreeRepMax = (set: Pick<RepMax, 'reps' | 'weightKg'>) =>
  estimateOneRepMax(set) / estimateOneRepMax({ reps: 3, weightKg: 1 })

/** The newest max for each exercise; a later test replaces an earlier one. */
export const latestMaxes = (maxes: readonly RepMax[]) => {
  const byExercise = new Map<string, RepMax>()
  for (const max of maxes) {
    const current = byExercise.get(max.exerciseId)
    if (!current || max.testedOn > current.testedOn) byExercise.set(max.exerciseId, max)
  }
  return byExercise
}
