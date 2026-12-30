'use server'

import { z } from 'zod'
import type { Result } from '@/lib/result'
import type { FitnessError } from '../domain/fitness.constants'
import { bodyCheckSchema } from '../domain/fitness-body-entry.entity'
import { bodyWeightDraftSchema } from '../domain/fitness-body-weight.entity'
import { todayRequestSchema } from '../domain/fitness-coach-today.entity'
import { exerciseDraftSchema } from '../domain/fitness-exercise.entity'
import { injuryDraftSchema } from '../domain/fitness-injury.entity'
import { repMaxDraftSchema } from '../domain/fitness-rep-max.entity'
import { liftRevisionSchema } from '../domain/fitness-revision.entity'
import { routineRequestSchema, routineSchema } from '../domain/fitness-routine.entity'
import {
  caloriesSchema,
  cardioInputSchema,
  liftSetInputSchema,
} from '../domain/fitness-workout.entity'
import type { FitnessContainer, FitnessOverview } from './fitness.container'
import { getSignedInFitness } from './fitness.queries'
import { sendFitnessTestAlert } from './fitness.rest-alerts'

// Server actions are functions that run on the server but can be called from the browser like
// any other function: Next.js turns each call into a request. Every action here does the same
// three things:
//   1. checks the input with zod, because anything can be sent to a server action;
//   2. builds the use cases for the signed-in person on the Supabase repositories, using their
//      own session, so the database's RLS rules decide what they may read and write;
//   3. runs one use case and returns its Result.
// The AI coach is plugged in here too, so Gemini and its key only ever run on the server.

const id = z.uuid()
const workoutStartSchema = z.object({ name: z.string().max(200), routineDayId: id.nullable() })
const setSchema = liftSetInputSchema.extend({
  exerciseId: id,
  workoutId: id,
  // The phone's own id and time for the set, so a set sent again is saved once (#feedback).
  id: id.optional(),
  doneAt: z.coerce.date<Date | string>().optional(),
})
const setChangeSchema = liftSetInputSchema
  .pick({ weightKg: true, reps: true, durationSeconds: true, effort: true })
  .extend({ id })
const caloriesChangeSchema = z.object({ workoutId: id, calories: caloriesSchema.nullable() })
const newExerciseSchema = z.union([
  z.object({ libraryKey: z.string().max(60) }),
  z.object({ draft: exerciseDraftSchema }),
])
const repMaxSaveSchema = z.object({
  id: id.nullable(),
  draft: repMaxDraftSchema.extend({ exerciseId: id }),
})
const injurySaveSchema = z.object({ id: id.nullable(), draft: injuryDraftSchema })

const run = async <Input, Output>(
  schema: z.ZodType<Input>,
  input: unknown,
  perform: (app: FitnessContainer, input: Input) => Promise<Result<Output, FitnessError>>,
): Promise<Result<Output, FitnessError>> => {
  const parsed = schema.safeParse(input)
  if (!parsed.success) return { ok: false, error: 'invalid-input' }
  const app = await getSignedInFitness()
  if (!app) return { ok: false, error: 'signed-out' }
  return perform(app, parsed.data)
}

/** Everything the screens show, read from the database. */
export const getOverviewAction = async (): Promise<Result<FitnessOverview, FitnessError>> => {
  const app = await getSignedInFitness()
  if (!app) return { ok: false, error: 'signed-out' }
  return { ok: true, value: await app.getOverview() }
}

// ----- workouts and sets -----

export const startWorkoutAction = async (input: unknown) =>
  run(workoutStartSchema, input, (app, start) => app.startWorkout(start))

export const logSetAction = async (input: unknown) =>
  run(setSchema, input, (app, set) => app.logSet(set))

export const updateSetAction = async (change: unknown) =>
  run(setChangeSchema, change, (app, valid) => app.updateSet(valid))

export const deleteSetAction = async (setId: unknown) =>
  run(id, setId, (app, valid) => app.deleteSet(valid))

// ----- rest timer alerts -----

const restAlertSchema = z.object({
  workoutId: id,
  exerciseName: z.string().max(60),
  seconds: z.number().int(),
})

/** Asks for a push when the rest just started ends, replacing any still pending. */
export const scheduleRestAlertAction = async (request: unknown) =>
  run(restAlertSchema, request, (app, valid) => app.scheduleRestAlert(valid))

/** Cancels the pending rest alert: the rest was skipped or the workout ended. */
export const cancelRestAlertAction = async () =>
  run(z.undefined(), undefined, (app) => app.cancelRestAlert())

/** Sends a test rest alert to the signed-in person's phones; true when one went out. */
export const sendRestTestAction = async (): Promise<boolean> => sendFitnessTestAlert()

const finishSchema = z.object({ workoutId: id, at: z.coerce.date<Date | string>().optional() })

export const finishWorkoutAction = async (workoutId: unknown, at?: unknown) =>
  run(finishSchema, { workoutId, at }, (app, valid) => app.finishWorkout(valid.workoutId, valid.at))

export const logCardioAction = async (input: unknown) =>
  run(cardioInputSchema, input, (app, cardio) => app.logCardio(cardio))

export const setCaloriesAction = async (input: unknown) =>
  run(caloriesChangeSchema, input, (app, change) => app.setCalories(change))

export const deleteWorkoutAction = async (workoutId: unknown) =>
  run(id, workoutId, (app, valid) => app.deleteWorkout(valid))

// ----- changing a finished workout -----

const liftRevisionActionSchema = liftRevisionSchema.extend({
  workoutId: id,
  startedAt: z.coerce.date<Date | string>(),
  endedAt: z.coerce.date<Date | string>(),
  sets: z.array(liftSetInputSchema.extend({ id, exerciseId: id })).max(200),
  removedSetIds: z.array(id).max(200),
})
const cardioRevisionSchema = z.object({ workoutId: id, cardio: cardioInputSchema })
const deletedWorkoutSchema = z.object({
  workoutId: id,
  setIds: z.array(id).max(1000),
  entryIds: z.array(id).max(1000),
})

export const reviseLiftingAction = async (input: unknown) =>
  run(liftRevisionActionSchema, input, (app, revision) => app.reviseLifting(revision))

export const reviseCardioAction = async (input: unknown) =>
  run(cardioRevisionSchema, input, (app, revision) => app.reviseCardio(revision))

/** Undoes a delete, with what `deleteWorkoutAction` said had gone. */
export const restoreWorkoutAction = async (input: unknown) =>
  run(deletedWorkoutSchema, input, (app, deleted) => app.restoreWorkout(deleted))

// ----- exercises, maxes, injuries and body weight -----

export const addExerciseAction = async (input: unknown) =>
  run(newExerciseSchema, input, (app, exercise) => app.addExercise(exercise))

export const saveRepMaxAction = async (input: unknown) =>
  run(repMaxSaveSchema, input, (app, max) => app.saveRepMax(max))

export const deleteRepMaxAction = async (maxId: unknown) =>
  run(id, maxId, (app, valid) => app.deleteRepMax(valid))

export const saveInjuryAction = async (input: unknown) =>
  run(injurySaveSchema, input, (app, injury) => app.saveInjury(injury))

export const deleteInjuryAction = async (injuryId: unknown) =>
  run(id, injuryId, (app, valid) => app.deleteInjury(valid))

export const logBodyWeightAction = async (input: unknown) =>
  run(bodyWeightDraftSchema, input, (app, weight) => app.logBodyWeight(weight))

export const saveBodyEntryAction = async (input: unknown) =>
  run(bodyCheckSchema, input, (app, check) => app.saveBodyEntry(check))

// ----- routines and the AI coach -----

export const draftRoutineAction = async (input: unknown) =>
  run(routineRequestSchema, input, (app, request) => app.draftRoutine(request))

/** Library lifts a plan uses that are not on the household's list yet. */
const newLiftsSchema = z.array(z.object({ id, libraryKey: z.string().max(60) })).max(80)
const routineSaveSchema = z.object({ routine: routineSchema, newLifts: newLiftsSchema })

export const saveRoutineAction = async (routine: unknown, newLifts: unknown = []) =>
  run(routineSaveSchema, { routine, newLifts }, (app, valid) =>
    app.saveRoutine(valid.routine, valid.newLifts),
  )

export const draftTodayAction = async (input: unknown) =>
  run(todayRequestSchema, input, (app, request) => app.draftToday(request))

export const startTodayAction = async (routine: unknown, newLifts: unknown = []) =>
  run(routineSaveSchema, { routine, newLifts }, (app, valid) =>
    app.startToday(valid.routine, valid.newLifts),
  )

export const getFormTipsAction = async (exerciseId: unknown) =>
  run(id, exerciseId, (app, valid) => app.getFormTips(valid))

export const estimateCaloriesAction = async (workoutId: unknown) =>
  run(id, workoutId, (app, valid) => app.estimateCalories(valid))
