import type { Result } from '@/lib/result'
import type { FitnessError } from '../domain/fitness.constants'
import { bodyAsk, routineDraftSchema } from '../domain/fitness-coach.entity'
import {
  recentTraining,
  todayAsk,
  todayRequestSchema,
  type TodayRequest,
} from '../domain/fitness-coach-today.entity'
import { toDayKey } from '../domain/fitness-day.entity'
import { lastSetsFor } from '../domain/fitness-session.entity'
import { previewFrom, readForCoach, type RoutinePreview } from './fitness-draft-routine.use-case'
import type { CoachDeps } from './fitness.ports'

/**
 * Asks the coach for one workout for today, around the last two weeks of training. Nothing is
 * saved until it is started. A lift done before gets the weight its card would suggest; the rest
 * start from the person's own maxes.
 */
export const draftToday =
  (deps: CoachDeps) =>
  async (request: TodayRequest): Promise<Result<RoutinePreview, FitnessError>> => {
    const parsed = todayRequestSchema.safeParse(request)
    if (!parsed.success) return { ok: false, error: 'invalid-input' }

    const [mine, cardio, routines] = await Promise.all([
      readForCoach(deps),
      deps.cardioEntries.list(),
      deps.routines.list(),
    ])
    const { sendFeelings = true, ...asked } = parsed.data
    const recent = recentTraining({ ...mine, cardio, now: deps.now() })
    const body = bodyAsk({ ...mine, today: toDayKey(deps.now()), sendFeelings })
    const reply = await deps.coach.planToday(todayAsk({ ...mine, request: asked, recent, body }))
    if (!reply.ok) return reply
    const draft = routineDraftSchema.safeParse(reply.value)
    if (!draft.success || draft.data.days.length !== 1) return { ok: false, error: 'coach-failed' }

    const plan = routines.find((one) => one.personId === deps.personId && one.isActive)
    return previewFrom(deps, mine, draft.data, {
      goal: plan?.goal ?? 'general',
      daysPerWeek: 1,
      lastSets: (exerciseId) => lastSetsFor(exerciseId, null, mine.sets, mine.workouts),
    })
  }
