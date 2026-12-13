import type { Result } from '@/lib/result'
import type { FitnessError } from '../domain/fitness.constants'
import {
  applyRoutineDraft,
  routineAsk,
  routineDraftSchema,
  type RemovedExercise,
} from '../domain/fitness-coach.entity'
import { toDayKey } from '../domain/fitness-day.entity'
import { latestMaxes } from '../domain/fitness-rep-max.entity'
import {
  routineRequestSchema,
  type Routine,
  type RoutineRequest,
} from '../domain/fitness-routine.entity'
import type { CoachDeps } from './fitness.ports'

/** A routine the coach drafted, not saved yet, and the lifts that were left out of it and why. */
export type RoutinePreview = { routine: Routine; removed: RemovedExercise[] }

/**
 * Asks the coach for a routine built from the person's maxes around their injuries. Nothing is
 * saved: the person looks at the preview first. Weights and injury rules are applied here, so a
 * lift that loads an "avoid" area never reaches the plan whatever the coach suggests.
 */
export const draftRoutine =
  ({ coach, exercises, repMaxes, injuries, personId, newId, now }: CoachDeps) =>
  async (request: RoutineRequest): Promise<Result<RoutinePreview, FitnessError>> => {
    const parsed = routineRequestSchema.safeParse(request)
    if (!parsed.success) return { ok: false, error: 'invalid-input' }

    const [allExercises, allMaxes, allInjuries] = await Promise.all([
      exercises.list(),
      repMaxes.list(),
      injuries.list(),
    ])
    const myMaxes = allMaxes.filter((max) => max.personId === personId)
    const myInjuries = allInjuries.filter((injury) => injury.personId === personId)
    const ask = routineAsk(parsed.data, allExercises, myMaxes, myInjuries)
    if (ask.lifts.length === 0) return { ok: false, error: 'no-exercises' }

    const reply = await coach.draftRoutine(ask)
    if (!reply.ok) return reply
    const draft = routineDraftSchema.safeParse(reply.value)
    if (!draft.success) return { ok: false, error: 'coach-failed' }

    const { days, removed } = applyRoutineDraft(draft.data, {
      exercises: allExercises,
      maxes: latestMaxes(myMaxes),
      injuries: myInjuries,
      newId,
    })
    if (days.length === 0) return { ok: false, error: 'coach-failed' }

    const routine: Routine = {
      id: newId(),
      personId,
      name: draft.data.name,
      goal: parsed.data.goal,
      daysPerWeek: parsed.data.daysPerWeek,
      startedOn: toDayKey(now()),
      madeBy: 'ai',
      summary: draft.data.summary,
      isActive: false,
      days,
    }
    return { ok: true, value: { routine, removed } }
  }
