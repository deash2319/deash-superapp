import { CARDIO_ACTIVITIES, type InjurySide, type Muscle } from './fitness.constants'
import { daysBetween, type BodyMark } from './fitness-body-entry.entity'
import { toDayKey } from './fitness-day.entity'
import type { Exercise } from './fitness-exercise.entity'
import { isOpenOn, type Injury } from './fitness-injury.entity'
import { areasLoadedBy, bodyPartOf, CARDIO_LOADS, isMuscle } from './fitness-muscle.entity'
import type { MuscleSession, MuscleWork } from './fitness-muscle-work.entity'
import type { CardioEntry, LiftSet, Workout } from './fitness-workout.entity'

/** Where the lifts behind a finding were done: their names, sets and last day. */
export type LiftsDone = { exerciseIds: string[]; names: string[]; sets: number; lastDay: string }

/** Something a check-in and the training behind it say together, to show the person. */
export type BodyFinding =
  /** An area marked as avoid was still loaded in the last week. */
  | { kind: 'avoid_loaded'; injury: Injury; done: LiftsDone }
  /** Marked as hurting, with no injury recorded for it. */
  | { kind: 'hurts'; mark: BodyMark }
  /** Too sore, from lifts aimed at it. */
  | { kind: 'too_sore'; mark: BodyMark; done: LiftsDone }
  /** Sore, but no lift aimed at it. `helped` is what it only helped with, if anything. */
  | { kind: 'sore_unaimed'; mark: BodyMark; helped: LiftsDone | null }
  /** Feels unworked though it was trained. Never a sign of a bad workout by itself. */
  | { kind: 'unworked_trained'; mark: BodyMark; done: LiftsDone; wentUp: boolean }
  /** Feels unworked, and it was. */
  | { kind: 'unworked_idle'; mark: BodyMark; helped: LiftsDone | null }

const WEEK_DAYS = 7

type Training = {
  workouts: readonly Workout[]
  sets: readonly LiftSet[]
  exercises: readonly Exercise[]
}

type Input = Training & {
  marks: readonly BodyMark[]
  injuries: readonly Injury[]
  work: ReadonlyMap<Muscle, MuscleWork>
  /** YYYY-MM-DD, the day of the check-in. */
  day: string
}

const summarize = (sessions: readonly MuscleSession[]): LiftsDone | null => {
  const last = sessions.at(-1)
  if (!last) return null
  const lifts = new Map(sessions.map((session) => [session.exerciseId, session.name]))
  return {
    exerciseIds: [...lifts.keys()],
    names: [...lifts.values()],
    sets: sessions.reduce((sum, session) => sum + session.sets, 0),
    lastDay: last.day,
  }
}

const overlaps = (a: InjurySide, b: InjurySide) => a === b || a === 'both' || b === 'both'

/** Every lift done that loads an injured area, workout by workout, oldest first. */
const liftsLoading = (injury: Injury, { workouts, sets, exercises }: Training) => {
  const loads = new Map(
    exercises
      .filter((exercise) => areasLoadedBy(exercise).includes(injury.area))
      .map((exercise) => [exercise.id, exercise]),
  )
  return workouts
    .toSorted((a, b) => a.startedAt.getTime() - b.startedAt.getTime())
    .flatMap((workout) => {
      const day = toDayKey(workout.startedAt)
      const done = sets.filter((set) => set.workoutId === workout.id)
      return [...Map.groupBy(done, (set) => set.exerciseId)].flatMap(([exerciseId, own]) => {
        const exercise = loads.get(exerciseId)
        if (!exercise) return []
        return [
          {
            workoutId: workout.id,
            exerciseId,
            name: exercise.name,
            day,
            sets: own.length,
            isMain: true,
            wentUp: false,
            isNew: false,
          },
        ]
      })
    })
}

const findingFor = (mark: BodyMark, input: Input): BodyFinding | null => {
  const { part, side, feeling } = mark
  if (feeling === 'hurts') {
    const isRecorded = input.injuries.some(
      (injury) =>
        isOpenOn(injury, input.day) &&
        bodyPartOf(injury.area) === part &&
        overlaps(injury.side, side),
    )
    return isRecorded ? null : { kind: 'hurts', mark }
  }
  const sessions = (isMuscle(part) && input.work.get(part)?.sessions) || []
  const done = summarize(sessions.filter((session) => session.isMain))
  const helped = summarize(sessions.filter((session) => !session.isMain))
  if (feeling === 'unworked') {
    if (!done) return { kind: 'unworked_idle', mark, helped }
    const wentUp = sessions.some((session) => session.isMain && session.wentUp)
    return { kind: 'unworked_trained', mark, done, wentUp }
  }
  if (feeling === 'too_sore') {
    return done ? { kind: 'too_sore', mark, done } : { kind: 'sore_unaimed', mark, helped }
  }
  // A good soreness is only worth a word when nothing that was logged explains it.
  return sessions.length === 0 ? { kind: 'sore_unaimed', mark, helped: null } : null
}

const rankOf = (finding: BodyFinding) => {
  switch (finding.kind) {
    case 'avoid_loaded':
    case 'hurts':
      return 0
    case 'too_sore':
      return 1
    case 'sore_unaimed':
      return finding.mark.feeling === 'too_sore' ? 1 : 3
    case 'unworked_trained':
      return 2
    case 'unworked_idle':
      return 4
  }
}

/** What stands out on one day, the most serious first. Plain rules: no AI is asked. */
export const bodyFindings = (input: Input): BodyFinding[] => {
  const loaded = input.injuries
    .filter((injury) => injury.level === 'avoid' && isOpenOn(injury, input.day))
    .flatMap((injury): BodyFinding[] => {
      const done = summarize(
        liftsLoading(injury, input).filter(({ day }) => {
          const ago = daysBetween(day, input.day)
          return day >= injury.startedOn && ago >= 0 && ago < WEEK_DAYS
        }),
      )
      return done ? [{ kind: 'avoid_loaded', injury, done }] : []
    })
  const felt = input.marks.flatMap((mark) => findingFor(mark, input) ?? [])
  return [...loaded, ...felt].toSorted((a, b) => rankOf(a) - rankOf(b))
}

export const TIMELINE_WEEKS = 12

/** One workout that loaded an injured area: the day, and what did it. */
export type InjuryLoad = { workoutId: string; day: string; names: string[] }
export type InjurySpan = { injury: Injury; loads: InjuryLoad[] }

/** Injuries open at any time from `from` to `today`, newest first, with what loaded each. */
export const injuryTimeline = (
  training: Training & { injuries: readonly Injury[]; cardio: readonly CardioEntry[] },
  from: string,
  today: string,
): InjurySpan[] =>
  training.injuries
    .filter(({ startedOn, healedOn }) => startedOn <= today && (!healedOn || healedOn >= from))
    .toSorted((a, b) => b.startedOn.localeCompare(a.startedOn))
    .map((injury) => {
      const start = injury.startedOn > from ? injury.startedOn : from
      const end = injury.healedOn ?? today
      const lifts = liftsLoading(injury, training)
      const loads = training.workouts.flatMap((workout): InjuryLoad[] => {
        const day = toDayKey(workout.startedAt)
        if (day < start || day > end) return []
        const names = [
          ...lifts.filter((lift) => lift.workoutId === workout.id).map((lift) => lift.name),
          ...training.cardio
            .filter(
              (entry) =>
                entry.workoutId === workout.id &&
                CARDIO_LOADS[entry.activity].includes(injury.area),
            )
            .map((entry) => CARDIO_ACTIVITIES[entry.activity].label),
        ]
        return names.length > 0 ? [{ workoutId: workout.id, day, names }] : []
      })
      return { injury, loads: loads.toSorted((a, b) => a.day.localeCompare(b.day)) }
    })
