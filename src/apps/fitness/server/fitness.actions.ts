'use server'

import { z } from 'zod'
import type { Result } from '@/lib/result'
import { supabaseEnv } from '@/lib/supabase/env'
import { createClient } from '@/lib/supabase/server'
import type { FitnessError } from '../domain/fitness.constants'
import { bodyWeightDraftSchema } from '../domain/fitness-body-weight.entity'
import { exerciseDraftSchema } from '../domain/fitness-exercise.entity'
import { injuryDraftSchema } from '../domain/fitness-injury.entity'
import { repMaxDraftSchema } from '../domain/fitness-rep-max.entity'
import { routineRequestSchema, routineSchema } from '../domain/fitness-routine.entity'
import {
  caloriesSchema,
  cardioInputSchema,
  liftSetInputSchema,
} from '../domain/fitness-workout.entity'
import {
  createSupabaseFitnessRepositories,
  findHouseholdId,
} from '../infrastructure/fitness-rows.supabase-repository'
import { geminiCoach } from './fitness-coach.gemini'
import {
  createFitnessContainer,
  type FitnessContainer,
  type FitnessOverview,
} from './fitness.container'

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
const setSchema = liftSetInputSchema.extend({ exerciseId: id, workoutId: id })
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

/**
 * The use cases for whoever is signed in, or null when nobody is (or they are in no household).
 * Built fresh for every request, because each request may come from a different person.
 */
const connect = async (): Promise<FitnessContainer | null> => {
  if (!supabaseEnv()) return null
  const client = await createClient()
  const { data } = await client.auth.getClaims()
  const userId = data?.claims.sub
  if (!userId) return null
  const householdId = await findHouseholdId(client, userId)
  if (!householdId) return null
  const repositories = createSupabaseFitnessRepositories(client, { householdId, userId })
  return createFitnessContainer(repositories, { personId: userId, coach: geminiCoach })
}

const run = async <Input, Output>(
  schema: z.ZodType<Input>,
  input: unknown,
  perform: (app: FitnessContainer, input: Input) => Promise<Result<Output, FitnessError>>,
): Promise<Result<Output, FitnessError>> => {
  const parsed = schema.safeParse(input)
  if (!parsed.success) return { ok: false, error: 'invalid-input' }
  const app = await connect()
  if (!app) return { ok: false, error: 'signed-out' }
  return perform(app, parsed.data)
}

/** Everything the screens show, read from the database. */
export const getOverviewAction = async (): Promise<Result<FitnessOverview, FitnessError>> => {
  const app = await connect()
  if (!app) return { ok: false, error: 'signed-out' }
  return { ok: true, value: await app.getOverview() }
}

// ----- workouts and sets -----

export const startWorkoutAction = async (input: unknown) =>
  run(workoutStartSchema, input, (app, start) => app.startWorkout(start))

export const logSetAction = async (input: unknown) =>
  run(setSchema, input, (app, set) => app.logSet(set))

export const deleteSetAction = async (setId: unknown) =>
  run(id, setId, (app, valid) => app.deleteSet(valid))

export const finishWorkoutAction = async (workoutId: unknown) =>
  run(id, workoutId, (app, valid) => app.finishWorkout(valid))

export const logCardioAction = async (input: unknown) =>
  run(cardioInputSchema, input, (app, cardio) => app.logCardio(cardio))

export const setCaloriesAction = async (input: unknown) =>
  run(caloriesChangeSchema, input, (app, change) => app.setCalories(change))

export const deleteWorkoutAction = async (workoutId: unknown) =>
  run(id, workoutId, (app, valid) => app.deleteWorkout(valid))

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

// ----- routines and the AI coach -----

export const draftRoutineAction = async (input: unknown) =>
  run(routineRequestSchema, input, (app, request) => app.draftRoutine(request))

export const saveRoutineAction = async (input: unknown) =>
  run(routineSchema, input, (app, routine) => app.saveRoutine(routine))

export const getFormTipsAction = async (exerciseId: unknown) =>
  run(id, exerciseId, (app, valid) => app.getFormTips(valid))

export const estimateCaloriesAction = async (workoutId: unknown) =>
  run(id, workoutId, (app, valid) => app.estimateCalories(valid))
