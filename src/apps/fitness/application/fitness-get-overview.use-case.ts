import type { BodyEntry } from '../domain/fitness-body-entry.entity'
import type { BodyWeight } from '../domain/fitness-body-weight.entity'
import type { Exercise } from '../domain/fitness-exercise.entity'
import type { Injury } from '../domain/fitness-injury.entity'
import type { RepMax } from '../domain/fitness-rep-max.entity'
import { findRoutineDay, routinesOn, type Routine } from '../domain/fitness-routine.entity'
import {
  isOpenWorkout,
  type CardioEntry,
  type LiftSet,
  type Workout,
} from '../domain/fitness-workout.entity'
import { todayFor, type FitnessDeps } from './fitness.ports'

/** Everything the screens show for one person; views are worked out from it with domain rules. */
export type FitnessOverview = {
  exercises: Exercise[]
  /** Newest first. */
  workouts: Workout[]
  liftSets: LiftSet[]
  cardioEntries: CardioEntry[]
  routine: Routine | null
  /** A new plan that starts later; the routine above carries on until then. */
  upcomingRoutine: Routine | null
  /** The plan the workout in progress follows, which may be a one-off from the coach. */
  openPlan: Routine | null
  repMaxes: RepMax[]
  injuries: Injury[]
  /** Newest first. */
  bodyWeights: BodyWeight[]
  /** How the body felt, newest first. Only ever the person's own. */
  bodyEntries: BodyEntry[]
}

export const EMPTY_OVERVIEW: FitnessOverview = {
  exercises: [],
  workouts: [],
  liftSets: [],
  cardioEntries: [],
  routine: null,
  upcomingRoutine: null,
  openPlan: null,
  repMaxes: [],
  injuries: [],
  bodyWeights: [],
  bodyEntries: [],
}

/** Loads the person's training, and the household's exercises, for every screen. */
export const getOverview =
  ({ personId, now, today, ...repos }: FitnessDeps) =>
  async (): Promise<FitnessOverview> => {
    const mine = <T extends { personId: string }>(rows: T[]) =>
      rows.filter((row) => row.personId === personId)
    const [
      exercises,
      workouts,
      liftSets,
      cardioEntries,
      routines,
      repMaxes,
      injuries,
      weights,
      bodyEntries,
    ] = await Promise.all([
      repos.exercises.list(),
      repos.workouts.list(),
      repos.liftSets.list(),
      repos.cardioEntries.list(),
      repos.routines.list(),
      repos.repMaxes.list(),
      repos.injuries.list(),
      repos.bodyWeights.list(),
      repos.bodyEntries.list(),
    ])
    const myWorkouts = mine(workouts).sort((a, b) => b.startedAt.getTime() - a.startedAt.getTime())
    const { current, upcoming } = routinesOn(mine(routines), todayFor({ now, today }))
    const open = myWorkouts.find(isOpenWorkout)
    const workoutIds = new Set(myWorkouts.map((workout) => workout.id))
    return {
      exercises: exercises.sort((a, b) => a.name.localeCompare(b.name)),
      workouts: myWorkouts,
      liftSets: liftSets.filter((set) => workoutIds.has(set.workoutId)),
      cardioEntries: cardioEntries.filter((entry) => workoutIds.has(entry.workoutId)),
      routine: current,
      upcomingRoutine: upcoming,
      openPlan:
        mine(routines).find((routine) => findRoutineDay(routine, open?.routineDayId ?? null)) ??
        null,
      repMaxes: mine(repMaxes),
      injuries: mine(injuries).sort((a, b) => b.startedOn.localeCompare(a.startedOn)),
      bodyWeights: mine(weights).sort((a, b) => b.measuredOn.localeCompare(a.measuredOn)),
      bodyEntries: mine(bodyEntries).sort((a, b) => b.feltOn.localeCompare(a.feltOn)),
    }
  }
