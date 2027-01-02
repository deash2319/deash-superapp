import type { Muscle, CardioActivity } from './fitness.constants'
import type { Exercise } from './fitness-exercise.entity'
import {
  FRIEND_MUSCLES,
  type FriendMuscle,
  type FriendSession,
  type FriendSessionType,
} from './fitness-friend-card.entity'
import { musclesOf } from './fitness-muscle.entity'
import { cardioName, workoutMinutes } from './fitness-workout.entity'
import type { CardioEntry, LiftSet, Workout } from './fitness-workout.entity'

/** The card's six regions, for each muscle this app knows. */
const REGION_OF: Record<Muscle, FriendMuscle> = {
  traps: 'back',
  shoulders: 'shoulders',
  chest: 'chest',
  upper_back: 'back',
  biceps: 'arms',
  triceps: 'arms',
  forearms: 'arms',
  abs: 'core',
  side_abs: 'core',
  lower_back: 'back',
  glutes: 'legs',
  inner_thighs: 'legs',
  quads: 'legs',
  hamstrings: 'legs',
  shins: 'legs',
  calves: 'legs',
}

const TYPE_OF: Record<CardioActivity, FriendSessionType> = {
  run: 'run',
  walk: 'walk',
  cycle: 'ride',
  row: 'other',
  swim: 'swim',
  dance: 'other',
  basketball: 'sport',
  elliptical: 'other',
  hiit: 'other',
  other: 'other',
}

/**
 * Words in a workout's name that could tell a friend about an injury or pain. People and the coach
 * name workouts after them ("Knee-friendly legs"), and a card must never say so.
 */
const TELLS_TOO_MUCH =
  /injur|pain|hurt|sore|ache|rehab|recover|physio|friendly|safe|gentle|careful|protect|strain|sprain|surgery|post.?op|\b(neck|elbow|wrist|hip|knee|ankle)s?\b/i

/** A workout's own name for a friend to see, or a plain one when it says too much. */
export const shareableTitle = (name: string, plain: string) =>
  !name.trim() || TELLS_TOO_MUCH.test(name) ? plain : name.trim()

type DayOfTraining = {
  workouts: readonly Workout[]
  sets: readonly LiftSet[]
  cardio: readonly CardioEntry[]
  exercises: readonly Exercise[]
}

const regionsOf = (sets: readonly LiftSet[], exercises: readonly Exercise[]) => {
  const worked = sets.flatMap((set) => {
    const exercise = exercises.find((each) => each.id === set.exerciseId)
    return exercise ? musclesOf(exercise).main.map((muscle) => REGION_OF[muscle]) : []
  })
  return FRIEND_MUSCLES.filter((region) => worked.includes(region))
}

const liftSession = (workout: Workout, { sets, exercises }: DayOfTraining): FriendSession => ({
  type: 'gym',
  title: shareableTitle(workout.name, 'Gym'),
  minutes: workoutMinutes(workout, workout.startedAt),
  km: null,
  muscles: regionsOf(
    sets.filter((set) => set.workoutId === workout.id),
    exercises,
  ),
})

const cardioSession = (workout: Workout, { cardio }: DayOfTraining): FriendSession => {
  const entry = cardio.find((each) => each.workoutId === workout.id)
  if (!entry) {
    return { type: 'other', title: 'Cardio', minutes: null, km: null, muscles: [] }
  }
  const isNamed = entry.activity === 'other' || entry.activity === 'dance'
  const plain = cardioName(entry)
  return {
    type: entry.danceStyle === 'class' ? 'class' : TYPE_OF[entry.activity],
    // "Other" says nothing, so a name the person gave it is used instead.
    title: isNamed ? shareableTitle(workout.name, plain) : plain,
    minutes: Math.round(entry.durationSeconds / 60),
    km: entry.distanceMeters === null ? null : Math.round(entry.distanceMeters / 10) / 100,
    muscles: [],
  }
}

/**
 * The workouts finished on a day, as a friend's card shows them, first one first. One still going
 * is left out: the card says what was done. Sets, weights, calories and notes never leave.
 *
 * @param dayOf Turns an instant into the person's own day.
 */
export const sessionsOn = (
  training: DayOfTraining,
  day: string,
  dayOf: (instant: Date) => string,
): FriendSession[] =>
  training.workouts
    .filter((workout) => workout.endedAt !== null && dayOf(workout.startedAt) === day)
    .toSorted((a, b) => a.startedAt.getTime() - b.startedAt.getTime())
    .map((workout) =>
      workout.kind === 'lift' ? liftSession(workout, training) : cardioSession(workout, training),
    )
