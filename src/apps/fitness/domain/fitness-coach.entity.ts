import { z } from 'zod'
import { BODY_AREA_LABELS, CAREFUL_MAX_PERCENT, NOTE_MAX_LENGTH } from './fitness.constants'
import { roundToStep, type Exercise } from './fitness-exercise.entity'
import { injuryLimitFor, type Injury } from './fitness-injury.entity'
import { estimateOneRepMax, type RepMax } from './fitness-rep-max.entity'
import type { RoutineDay, RoutineExercise } from './fitness-routine.entity'

/*
 * What the AI coach sends back. Everything it says is checked here before the app uses it: the
 * coach suggests, the rules below decide.
 */

const text = (max: number) => z.string().trim().min(1).max(max)

export const routineDraftSchema = z.object({
  name: text(60),
  summary: text(600),
  days: z
    .array(
      z.object({
        name: text(40),
        exercises: z
          .array(
            z
              .object({
                /** A key from the exercise list the coach was given. */
                exerciseKey: text(40),
                sets: z.number().int().min(1).max(8),
                repsLow: z.number().int().min(1).max(30),
                repsHigh: z.number().int().min(1).max(30),
                /** Share of the estimated one-rep max to start at; null for body-weight moves. */
                percentOfMax: z.number().min(30).max(100).nullable(),
                restSeconds: z.number().int().min(30).max(300),
                note: z.string().trim().max(NOTE_MAX_LENGTH),
              })
              .refine(({ repsLow, repsHigh }) => repsHigh >= repsLow),
          )
          .min(1)
          .max(10),
      }),
    )
    .min(1)
    .max(7),
})
export type RoutineDraft = z.infer<typeof routineDraftSchema>

export const formTipsSchema = z.object({
  cues: z.array(text(200)).min(1).max(6),
  mistakes: z.array(text(200)).max(5),
  /** How to adapt the lift around the person's injuries; empty when none apply. */
  injuryNotes: z.array(text(200)).max(4),
})
export type FormTips = z.infer<typeof formTipsSchema>

export const calorieEstimateSchema = z.object({
  kcal: z.number().int().min(0).max(5000),
  note: z.string().trim().max(NOTE_MAX_LENGTH),
})
export type CalorieEstimate = z.infer<typeof calorieEstimateSchema>

export type RemovedExercise = { exerciseKey: string; reason: string }

type DraftContext = {
  /** The person's exercises that have a library key; the coach may only use these. */
  exercises: readonly Exercise[]
  maxes: ReadonlyMap<string, RepMax>
  injuries: readonly Injury[]
  newId: () => string
}

const floorToStep = (weightKg: number, stepKg: number) =>
  Math.round(Math.floor(weightKg / stepKg) * stepKg * 100) / 100

const percentFor = (asked: number | null, isCareful: boolean) =>
  asked !== null && isCareful ? Math.min(asked, CAREFUL_MAX_PERCENT) : asked

/**
 * Turns the coach's draft into routine days. Exercises it made up, and any that load an area the
 * person marked "avoid", are dropped; "careful" areas get a lighter cap and a note. Starting
 * weights come from the person's own maxes, never from the coach.
 */
export const applyRoutineDraft = (draft: RoutineDraft, context: DraftContext) => {
  const byKey = new Map(context.exercises.flatMap((e) => (e.libraryKey ? [[e.libraryKey, e]] : [])))
  const removed: RemovedExercise[] = []

  const toExercise = (
    planned: RoutineDraft['days'][number]['exercises'][number],
  ): RoutineExercise | null => {
    const exercise = byKey.get(planned.exerciseKey)
    if (!exercise) {
      removed.push({ exerciseKey: planned.exerciseKey, reason: 'not in your exercise list' })
      return null
    }
    const limit = injuryLimitFor(exercise, context.injuries)
    const areas = limit?.areas.map((area) => BODY_AREA_LABELS[area].toLowerCase()).join(', ')
    if (limit?.level === 'avoid') {
      removed.push({ exerciseKey: planned.exerciseKey, reason: `loads your ${areas}` })
      return null
    }
    const max = context.maxes.get(exercise.id)
    const percent = percentFor(planned.percentOfMax, limit?.level === 'careful')
    const rawKg = max && percent !== null ? (estimateOneRepMax(max) * percent) / 100 : null
    // A careful lift rounds down, so the cap is never passed by rounding.
    const targetKg =
      rawKg === null
        ? null
        : limit
          ? floorToStep(rawKg, exercise.stepKg)
          : roundToStep(rawKg, exercise.stepKg)
    const carefulNote = limit ? `Go lighter: your ${areas} is marked careful.` : ''
    return {
      id: context.newId(),
      exerciseId: exercise.id,
      sets: planned.sets,
      repsLow: planned.repsLow,
      repsHigh: planned.repsHigh,
      targetKg,
      restSeconds: planned.restSeconds,
      note: [carefulNote, planned.note].filter(Boolean).join(' ').slice(0, NOTE_MAX_LENGTH),
    }
  }

  const days: RoutineDay[] = draft.days
    .map((day) => ({
      id: context.newId(),
      name: day.name,
      exercises: day.exercises.map(toExercise).filter((e): e is RoutineExercise => e !== null),
    }))
    .filter((day) => day.exercises.length > 0)

  return { days, removed }
}
