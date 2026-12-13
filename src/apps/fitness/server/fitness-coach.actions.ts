'use server'

import type { z } from 'zod'
import type { Result } from '@/lib/result'
import { supabaseEnv } from '@/lib/supabase/env'
import { createClient } from '@/lib/supabase/server'
import type { CoachError } from '../application/fitness.ports'
import {
  calorieAskSchema,
  formTipsAskSchema,
  routineAskSchema,
  type CalorieAsk,
  type CalorieEstimate,
  type FormTips,
  type FormTipsAsk,
  type RoutineAsk,
  type RoutineDraft,
} from '../domain/fitness-coach.entity'
import { geminiCoach } from './fitness-coach.gemini'

const isSignedIn = async () => {
  if (!supabaseEnv()) return false
  const supabase = await createClient()
  const { data } = await supabase.auth.getClaims()
  return Boolean(data?.claims)
}

/**
 * Checks the ask again on the server and drops anything it does not list, so only the fields in
 * the schema ever reach Gemini. Only signed-in household members can use the coach.
 */
const guarded = async <Ask, Out>(
  schema: z.ZodType<Ask>,
  input: unknown,
  call: (ask: Ask) => Promise<Result<Out, CoachError>>,
): Promise<Result<Out, CoachError>> => {
  const parsed = schema.safeParse(input)
  if (!parsed.success) return { ok: false, error: 'coach-failed' }
  if (!(await isSignedIn())) return { ok: false, error: 'coach-unavailable' }
  return call(parsed.data)
}

export const draftRoutineAction = async (
  ask: RoutineAsk,
): Promise<Result<RoutineDraft, CoachError>> =>
  guarded(routineAskSchema, ask, geminiCoach.draftRoutine)

export const formTipsAction = async (ask: FormTipsAsk): Promise<Result<FormTips, CoachError>> =>
  guarded(formTipsAskSchema, ask, geminiCoach.formTips)

export const estimateCaloriesAction = async (
  ask: CalorieAsk,
): Promise<Result<CalorieEstimate, CoachError>> =>
  guarded(calorieAskSchema, ask, geminiCoach.estimateCalories)
