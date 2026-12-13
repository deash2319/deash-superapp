import type { BodyWeight } from '../domain/fitness-body-weight.entity'
import type { Exercise } from '../domain/fitness-exercise.entity'
import type { Injury } from '../domain/fitness-injury.entity'
import type { RepMax } from '../domain/fitness-rep-max.entity'
import type { Routine } from '../domain/fitness-routine.entity'
import type { CardioEntry, LiftSet, Workout } from '../domain/fitness-workout.entity'
import type { RowRepository } from './fitness-rows.repository'

/** Makes the id for a new row, so a row has its id before it is saved anywhere. */
export type NewId = () => string

/** The current time; injected so tests and sample data can fix it. */
export type Now = () => Date

export type FitnessRepositories = {
  exercises: RowRepository<Exercise>
  workouts: RowRepository<Workout>
  liftSets: RowRepository<LiftSet>
  cardioEntries: RowRepository<CardioEntry>
  routines: RowRepository<Routine>
  repMaxes: RowRepository<RepMax>
  injuries: RowRepository<Injury>
  bodyWeights: RowRepository<BodyWeight>
}

/** What every use case runs with: the repositories, whose training it is, ids and the time. */
export type FitnessDeps = FitnessRepositories & { personId: string; newId: NewId; now: Now }
