import type { BodyWeight } from '../domain/fitness-body-weight.entity'
import type { Exercise } from '../domain/fitness-exercise.entity'
import type { Injury } from '../domain/fitness-injury.entity'
import type { RepMax } from '../domain/fitness-rep-max.entity'
import type { Routine } from '../domain/fitness-routine.entity'
import type { CardioEntry, LiftSet, Workout } from '../domain/fitness-workout.entity'
import type { FitnessDeps } from './fitness.ports'

/** Everything the screens show for one person; views are worked out from it with domain rules. */
export type FitnessOverview = {
  exercises: Exercise[]
  /** Newest first. */
  workouts: Workout[]
  liftSets: LiftSet[]
  cardioEntries: CardioEntry[]
  routine: Routine | null
  repMaxes: RepMax[]
  injuries: Injury[]
  /** Newest first. */
  bodyWeights: BodyWeight[]
}

export const EMPTY_OVERVIEW: FitnessOverview = {
  exercises: [],
  workouts: [],
  liftSets: [],
  cardioEntries: [],
  routine: null,
  repMaxes: [],
  injuries: [],
  bodyWeights: [],
}

/** Loads the person's training, and the household's exercises, for every screen. */
export const getOverview =
  ({ personId, ...repos }: FitnessDeps) =>
  async (): Promise<FitnessOverview> => {
    const mine = <T extends { personId: string }>(rows: T[]) =>
      rows.filter((row) => row.personId === personId)
    const [exercises, workouts, liftSets, cardioEntries, routines, repMaxes, injuries, weights] =
      await Promise.all([
        repos.exercises.list(),
        repos.workouts.list(),
        repos.liftSets.list(),
        repos.cardioEntries.list(),
        repos.routines.list(),
        repos.repMaxes.list(),
        repos.injuries.list(),
        repos.bodyWeights.list(),
      ])
    const myWorkouts = mine(workouts).sort((a, b) => b.startedAt.getTime() - a.startedAt.getTime())
    const workoutIds = new Set(myWorkouts.map((workout) => workout.id))
    return {
      exercises: exercises.sort((a, b) => a.name.localeCompare(b.name)),
      workouts: myWorkouts,
      liftSets: liftSets.filter((set) => workoutIds.has(set.workoutId)),
      cardioEntries: cardioEntries.filter((entry) => workoutIds.has(entry.workoutId)),
      routine: mine(routines).find((routine) => routine.isActive) ?? null,
      repMaxes: mine(repMaxes),
      injuries: mine(injuries).sort((a, b) => b.startedOn.localeCompare(a.startedOn)),
      bodyWeights: mine(weights).sort((a, b) => b.measuredOn.localeCompare(a.measuredOn)),
    }
  }
