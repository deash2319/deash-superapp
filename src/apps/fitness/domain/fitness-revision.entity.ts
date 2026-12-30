import { z } from 'zod'
import { fromDayAndTime, toDayKey, toTimeKey } from './fitness-day.entity'
import { isTimed, type Exercise } from './fitness-exercise.entity'
import { CLOCK_SLACK_MS } from './fitness.constants'
import { liftSetInputSchema, type LiftSet, type Workout } from './fitness-workout.entity'

/*
 * Correcting a finished workout (Deon, 30 Dec). The screen keeps a draft and sends one revision:
 * what the workout is called, when it was, and only the sets that differ, so a set it never
 * showed is never touched.
 */

export const liftRevisionSchema = z.object({
  workoutId: z.string().min(1),
  name: z.string().trim().min(1).max(60),
  startedAt: z.date(),
  endedAt: z.date(),
  /** Sets that changed, and new ones with an id made on the phone. */
  sets: z.array(liftSetInputSchema.extend({ id: z.string().min(1) })).max(200),
  removedSetIds: z.array(z.string().min(1)).max(200),
})
export type LiftRevision = z.infer<typeof liftRevisionSchema>

type Span = { startedAt: Date; endedAt: Date }

/** A workout that is over: it ends after it starts, and not in the future. */
export const isFinishedSpan = (startedAt: Date, endedAt: Date, now: Date) =>
  endedAt > startedAt && endedAt.getTime() <= now.getTime() + CLOCK_SLACK_MS

/** What the date and time inputs of a workout hold. */
export type TimeFields = { day: string; start: string; end: string }

export const timeFieldsOf = ({ startedAt, endedAt }: Workout): TimeFields => ({
  day: toDayKey(startedAt),
  start: toTimeKey(startedAt),
  end: toTimeKey(endedAt ?? startedAt),
})

/**
 * The times the inputs say, or null while one is empty. An end at or before the start is the next
 * day, for a workout past midnight. Untouched inputs give the workout's exact times back, since
 * they only hold whole minutes.
 */
export const revisedTimes = (workout: Workout, fields: TimeFields): Span | null => {
  const saved = timeFieldsOf(workout)
  const isSameStart = fields.day === saved.day && fields.start === saved.start
  if (isSameStart && fields.end === saved.end && workout.endedAt) {
    return { startedAt: workout.startedAt, endedAt: workout.endedAt }
  }
  const start = fromDayAndTime(fields.day, fields.start)
  const endedAt = fromDayAndTime(fields.day, fields.end)
  if (!start || !endedAt) return null
  if (endedAt <= start) endedAt.setDate(endedAt.getDate() + 1)
  return { startedAt: isSameStart ? workout.startedAt : start, endedAt }
}

/** When a set was done once its workout has moved: as long after the start, and never outside it. */
export const movedSetTime = (doneAt: Date, from: Pick<Workout, 'startedAt'>, to: Span) => {
  const moved = doneAt.getTime() + to.startedAt.getTime() - from.startedAt.getTime()
  return new Date(Math.min(to.endedAt.getTime(), Math.max(to.startedAt.getTime(), moved)))
}

const isSameSet = (a: LiftSet, b: LiftSet) =>
  a.weightKg === b.weightKg &&
  a.reps === b.reps &&
  (a.durationSeconds ?? null) === (b.durationSeconds ?? null) &&
  (a.effort ?? null) === (b.effort ?? null)

/** What to send for a draft of the workout, or null when nothing in it differs. */
export const liftRevision = (
  workout: Workout,
  before: readonly LiftSet[],
  draft: Span & { name: string; sets: readonly LiftSet[] },
): LiftRevision | null => {
  const saved = new Map(before.map((set) => [set.id, set]))
  const kept = new Set(draft.sets.map((set) => set.id))
  const changed = draft.sets.filter((set) => {
    const old = saved.get(set.id)
    return !old || !isSameSet(old, set)
  })
  const removedSetIds = before.filter((set) => !kept.has(set.id)).map((set) => set.id)
  const name = draft.name.trim()
  const isSame =
    name === workout.name &&
    draft.startedAt.getTime() === workout.startedAt.getTime() &&
    draft.endedAt.getTime() === workout.endedAt?.getTime() &&
    changed.length === 0 &&
    removedSetIds.length === 0
  if (isSame) return null
  return {
    workoutId: workout.id,
    name,
    startedAt: draft.startedAt,
    endedAt: draft.endedAt,
    sets: changed.map(({ id, exerciseId, reps, weightKg, durationSeconds, effort }) => ({
      id,
      exerciseId,
      reps,
      weightKg,
      durationSeconds: durationSeconds ?? null,
      effort: effort ?? null,
    })),
    removedSetIds,
  }
}

/** An exercise as far as a first set of it goes. */
export type SetExercise = Pick<Exercise, 'id' | 'name' | 'measure'>

const FIRST_REPS = 8
const FIRST_HOLD_SECONDS = 30

/** A set to fill in: like the one before it, or a plain start when there is none. */
export const newLiftSet = (
  blank: Pick<LiftSet, 'id' | 'workoutId' | 'setNo' | 'doneAt'>,
  exercise: SetExercise,
  previous: LiftSet | null,
): LiftSet => {
  const set = { ...blank, exerciseId: exercise.id }
  if (isTimed(exercise)) {
    return {
      ...set,
      weightKg: previous?.weightKg ?? 0,
      reps: 0,
      durationSeconds: previous?.durationSeconds ?? FIRST_HOLD_SECONDS,
    }
  }
  // No weight with nothing to go on: a number would look like advice.
  return { ...set, weightKg: previous?.weightKg ?? 0, reps: previous?.reps ?? FIRST_REPS }
}
