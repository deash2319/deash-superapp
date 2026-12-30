import type { Result } from '@/lib/result'
import type { FitnessError } from '../domain/fitness.constants'
import {
  applyRoutineDraft,
  routineAsk,
  routineDraftSchema,
  type RemovedExercise,
} from '../domain/fitness-coach.entity'
import { threeRepMaxes } from '../domain/fitness-bests.entity'
import { coachLifts } from '../domain/fitness-coach-lifts.entity'
import { toDayKey } from '../domain/fitness-day.entity'
import type { Exercise } from '../domain/fitness-exercise.entity'
import { setsOf } from '../domain/fitness-workout.entity'
import {
  routineRequestSchema,
  type Routine,
  type RoutineDay,
  type RoutineRequest,
} from '../domain/fitness-routine.entity'
import type { CoachDeps } from './fitness.ports'

/**
 * A routine the coach drafted, not saved yet: the lifts it uses that are new to the household's
 * list, and the ones left out and why.
 */
export type RoutinePreview = {
  routine: Routine
  newLifts: Exercise[]
  removed: RemovedExercise[]
}

/** The lifts of a plan that are not on the household's list yet. */
export const newLiftsIn = (
  days: readonly RoutineDay[],
  lifts: readonly Exercise[],
  knownIds: ReadonlySet<string>,
) => {
  const used = new Set(days.flatMap((day) => day.exercises.map((planned) => planned.exerciseId)))
  return lifts.filter((lift) => used.has(lift.id) && !knownIds.has(lift.id))
}

/** Said next to a preview for a lift the coach was never offered. */
export const uncheckedLift = ({ id, name }: Exercise): RemovedExercise => ({
  exerciseKey: id,
  name,
  reason: 'has no body areas set, so it could not be checked against your injuries',
})

/**
 * Asks the coach for a routine built from the person's maxes around their injuries. Nothing is
 * saved: the person looks at the preview first. Weights and injury rules are applied here, so a
 * lift that loads an "avoid" area never reaches the plan whatever the coach suggests.
 */
export const draftRoutine =
  ({ coach, exercises, workouts, liftSets, repMaxes, injuries, personId, newId, now }: CoachDeps) =>
  async (request: RoutineRequest): Promise<Result<RoutinePreview, FitnessError>> => {
    const parsed = routineRequestSchema.safeParse(request)
    if (!parsed.success) return { ok: false, error: 'invalid-input' }

    const [allExercises, allWorkouts, allSets, allMaxes, allInjuries] = await Promise.all([
      exercises.list(),
      workouts.list(),
      liftSets.list(),
      repMaxes.list(),
      injuries.list(),
    ])
    const myMaxes = allMaxes.filter((max) => max.personId === personId)
    const myInjuries = allInjuries.filter((injury) => injury.personId === personId)
    const mySets = setsOf(
      allSets,
      allWorkouts.filter((workout) => workout.personId === personId),
    )
    const maxes = threeRepMaxes(allExercises, mySets, myMaxes)
    const { lifts, unchecked } = coachLifts(allExercises, myInjuries, newId)
    const knownIds = new Set(allExercises.map((exercise) => exercise.id))

    const reply = await coach.draftRoutine(
      routineAsk(parsed.data, lifts, maxes, myInjuries, knownIds),
    )
    if (!reply.ok) return reply
    const draft = routineDraftSchema.safeParse(reply.value)
    if (!draft.success) return { ok: false, error: 'coach-failed' }

    const { days, removed } = applyRoutineDraft(draft.data, {
      exercises: lifts,
      maxes,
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
    return {
      ok: true,
      value: {
        routine,
        newLifts: newLiftsIn(days, lifts, knownIds),
        removed: [...removed, ...unchecked.map(uncheckedLift)],
      },
    }
  }
