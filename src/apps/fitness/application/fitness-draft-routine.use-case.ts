import type { Result } from '@/lib/result'
import type { FitnessError } from '../domain/fitness.constants'
import {
  applyRoutineDraft,
  bodyAsk,
  routineAsk,
  routineDraftSchema,
  type RemovedExercise,
  type RoutineDraft,
} from '../domain/fitness-coach.entity'
import { tooSoreMuscles } from '../domain/fitness-body-entry.entity'
import { threeRepMaxes } from '../domain/fitness-bests.entity'
import { coachLifts } from '../domain/fitness-coach-lifts.entity'
import { toDayKey } from '../domain/fitness-day.entity'
import type { Exercise } from '../domain/fitness-exercise.entity'
import { setsOf, type LiftSet } from '../domain/fitness-workout.entity'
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

/** The person's training as the coach use cases need it, and the lifts the coach may choose from. */
export const readForCoach = async ({
  exercises,
  workouts,
  liftSets,
  repMaxes,
  injuries,
  bodyEntries,
  personId,
  newId,
}: CoachDeps) => {
  const [allExercises, allWorkouts, allSets, allMaxes, allInjuries, allEntries] = await Promise.all(
    [
      exercises.list(),
      workouts.list(),
      liftSets.list(),
      repMaxes.list(),
      injuries.list(),
      bodyEntries.list(),
    ],
  )
  const mine = <Row extends { personId: string }>(rows: readonly Row[]) =>
    rows.filter((row) => row.personId === personId)
  const myWorkouts = mine(allWorkouts)
  const myInjuries = mine(allInjuries)
  const sets = setsOf(allSets, myWorkouts)
  return {
    exercises: allExercises,
    workouts: myWorkouts,
    sets,
    injuries: myInjuries,
    bodyEntries: mine(allEntries),
    maxes: threeRepMaxes(allExercises, sets, mine(allMaxes)),
    knownIds: new Set(allExercises.map((exercise) => exercise.id)),
    ...coachLifts(allExercises, myInjuries, newId),
  }
}

type PlanOptions = Pick<Routine, 'goal' | 'daysPerWeek'> & {
  /** Carries lifts on from these sets instead of starting them from a max. */
  lastSets?: (exerciseId: string) => readonly LiftSet[]
}

/** Applies the app's rules to a draft: weights, injuries, and which lifts are new to the list. */
export const previewFrom = (
  { personId, newId, now }: CoachDeps,
  {
    lifts,
    unchecked,
    maxes,
    injuries,
    bodyEntries,
    knownIds,
  }: Awaited<ReturnType<typeof readForCoach>>,
  draft: RoutineDraft,
  { goal, daysPerWeek, lastSets }: PlanOptions,
): Result<RoutinePreview, FitnessError> => {
  const { days, removed } = applyRoutineDraft(draft, {
    exercises: lifts,
    maxes,
    injuries,
    newId,
    lastSets,
    tooSore: tooSoreMuscles(bodyEntries, toDayKey(now())),
  })
  if (days.length === 0) return { ok: false, error: 'coach-failed' }
  const routine: Routine = {
    id: newId(),
    personId,
    name: draft.name,
    goal,
    daysPerWeek,
    startedOn: toDayKey(now()),
    madeBy: 'ai',
    summary: draft.summary,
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

/**
 * Asks the coach for a routine built from the person's maxes around their injuries. Nothing is
 * saved: the person looks at the preview first. Weights and injury rules are applied here, so a
 * lift that loads an "avoid" area never reaches the plan whatever the coach suggests.
 */
export const draftRoutine =
  (deps: CoachDeps) =>
  async (request: RoutineRequest): Promise<Result<RoutinePreview, FitnessError>> => {
    const parsed = routineRequestSchema.safeParse(request)
    if (!parsed.success) return { ok: false, error: 'invalid-input' }
    const { sendFeelings = true, ...asked } = parsed.data
    const mine = await readForCoach(deps)
    const body = bodyAsk({ ...mine, today: toDayKey(deps.now()), sendFeelings })
    const reply = await deps.coach.draftRoutine(
      routineAsk(asked, mine.lifts, mine.maxes, mine.injuries, mine.knownIds, body),
    )
    if (!reply.ok) return reply
    const draft = routineDraftSchema.safeParse(reply.value)
    if (!draft.success) return { ok: false, error: 'coach-failed' }
    return previewFrom(deps, mine, draft.data, parsed.data)
  }
