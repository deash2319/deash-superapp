import type { Result } from '@/lib/result'
import { z } from 'zod'
import type { FitnessError } from '../domain/fitness.constants'
import { REST_ALERT_MAX_MS } from '../domain/fitness-rest-alert.entity'
import { isOpenWorkout } from '../domain/fitness-workout.entity'
import type { FitnessDeps } from './fitness.ports'
import type { RestAlertRepository } from './fitness-rest-alert.repository'

const requestSchema = z.object({
  workoutId: z.string().min(1),
  exerciseName: z.string().trim().min(1).max(60),
  seconds: z
    .number()
    .int()
    .min(10)
    .max(REST_ALERT_MAX_MS / 1000),
})

/** A rest that just started: how long it is, and what to lift next. */
export type RestAlertRequest = z.input<typeof requestSchema>

type ScheduleDeps = FitnessDeps & { restAlerts: RestAlertRepository }

/**
 * Asks for a push when the rest ends, replacing any rest alert still pending. Only during the
 * person's own open workout, so a stray call never buzzes later.
 */
export const scheduleRestAlert =
  ({ workouts, restAlerts, personId, newId, now }: ScheduleDeps) =>
  async (request: RestAlertRequest): Promise<Result<null, FitnessError>> => {
    const parsed = requestSchema.safeParse(request)
    if (!parsed.success) return { ok: false, error: 'invalid-input' }
    const workout = await workouts.findById(parsed.data.workoutId)
    if (!workout || workout.personId !== personId) return { ok: false, error: 'not-found' }
    if (!isOpenWorkout(workout)) return { ok: false, error: 'no-open-workout' }
    await restAlerts.replace({
      id: newId(),
      personId,
      workoutId: workout.id,
      exerciseName: parsed.data.exerciseName,
      dueAt: new Date(now().getTime() + parsed.data.seconds * 1000),
    })
    return { ok: true, value: null }
  }

/** Cancels the person's pending rest alert: the rest was skipped, or the workout finished. */
export const cancelRestAlert =
  ({ restAlerts, personId }: Pick<ScheduleDeps, 'restAlerts' | 'personId'>) =>
  async (): Promise<Result<null, FitnessError>> => {
    await restAlerts.cancel(personId)
    return { ok: true, value: null }
  }
