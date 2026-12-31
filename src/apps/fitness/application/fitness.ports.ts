import type { Result } from '@/lib/result'
import type { FitnessError } from '../domain/fitness.constants'
import type { BodyWeight } from '../domain/fitness-body-weight.entity'
import type {
  CalorieAsk,
  CalorieEstimate,
  FormTips,
  FormTipsAsk,
  RoutineAsk,
  RoutineDraft,
} from '../domain/fitness-coach.entity'
import type { TodayAsk } from '../domain/fitness-coach-today.entity'
import { toDayKey } from '../domain/fitness-day.entity'
import type { Exercise } from '../domain/fitness-exercise.entity'
import type { Injury } from '../domain/fitness-injury.entity'
import type { RepMax } from '../domain/fitness-rep-max.entity'
import type { Routine } from '../domain/fitness-routine.entity'
import type { CardioEntry, LiftSet, Workout } from '../domain/fitness-workout.entity'
import type { BodyEntryRepository } from './fitness-body-entry.repository'
import type { RestorableRows, RowRepository } from './fitness-rows.repository'

/** Makes the id for a new row, so a row has its id before it is saved anywhere. */
export type NewId = () => string

/** The current time; injected so tests and sample data can fix it. */
export type Now = () => Date

export type FitnessRepositories = {
  exercises: RowRepository<Exercise>
  workouts: RestorableRows<Workout>
  liftSets: RestorableRows<LiftSet>
  cardioEntries: RestorableRows<CardioEntry>
  routines: RowRepository<Routine>
  repMaxes: RowRepository<RepMax>
  injuries: RowRepository<Injury>
  bodyWeights: RowRepository<BodyWeight>
  bodyEntries: BodyEntryRepository
}

/** What every use case runs with: the repositories, whose training it is, ids and the time. */
export type FitnessDeps = FitnessRepositories & {
  personId: string
  newId: NewId
  now: Now
  /** The person's own day, YYYY-MM-DD: the server's clock can be a day behind. */
  today?: () => string
}

/** The person's day, or the server's when theirs is not known. */
export const todayFor = ({ today, now }: Pick<FitnessDeps, 'today' | 'now'>) =>
  today?.() ?? toDayKey(now())

/** Why the coach gave no answer, in terms the screens can put into words. */
export type CoachError = Extract<FitnessError, 'coach-unavailable' | 'coach-busy' | 'coach-failed'>

/**
 * The AI coach. The real one calls Gemini through server actions, so the key never reaches the
 * browser; tests pass a fake. Each ask is already cut down to what the answer needs.
 */
export type FitnessCoach = {
  draftRoutine: (ask: RoutineAsk) => Promise<Result<RoutineDraft, CoachError>>
  /** One workout for today, as a draft with one day. */
  planToday: (ask: TodayAsk) => Promise<Result<RoutineDraft, CoachError>>
  formTips: (ask: FormTipsAsk) => Promise<Result<FormTips, CoachError>>
  estimateCalories: (ask: CalorieAsk) => Promise<Result<CalorieEstimate, CoachError>>
}

/** What the coach use cases run with. */
export type CoachDeps = FitnessDeps & { coach: FitnessCoach }
