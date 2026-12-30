import { describe, expect, it } from 'vitest'
import type { LiftSet, Workout } from './fitness-workout.entity'
import {
  isFinishedSpan,
  liftRevision,
  liftRevisionSchema,
  movedSetTime,
  newLiftSet,
  revisedTimes,
  timeFieldsOf,
} from './fitness-revision.entity'

const workout: Workout = {
  id: 'w1',
  personId: 'p1',
  kind: 'lift',
  name: 'Push day',
  routineDayId: null,
  startedAt: new Date(2026, 11, 12, 18, 0, 20),
  endedAt: new Date(2026, 11, 12, 19, 5, 40),
  note: '',
  calories: null,
}
const set = (id: string, rest: Partial<LiftSet> = {}): LiftSet => ({
  id,
  workoutId: 'w1',
  exerciseId: 'bench',
  setNo: 1,
  reps: 8,
  weightKg: 60,
  doneAt: new Date(2026, 11, 12, 18, 10),
  ...rest,
})

describe('revisedTimes', () => {
  const fields = timeFieldsOf(workout)

  it('keeps the exact times when nothing was touched', () => {
    expect(fields).toEqual({ day: '2026-12-12', start: '18:00', end: '19:05' })
    expect(revisedTimes(workout, fields)).toEqual({
      startedAt: workout.startedAt,
      endedAt: workout.endedAt,
    })
  })

  it('moves a workout to another day', () => {
    expect(revisedTimes(workout, { ...fields, day: '2026-12-10' })).toEqual({
      startedAt: new Date(2026, 11, 10, 18),
      endedAt: new Date(2026, 11, 10, 19, 5),
    })
  })

  it('takes an end before the start as past midnight', () => {
    expect(revisedTimes(workout, { ...fields, start: '23:30', end: '00:45' })).toEqual({
      startedAt: new Date(2026, 11, 12, 23, 30),
      endedAt: new Date(2026, 11, 13, 0, 45),
    })
  })

  it('has no times while a field is empty', () => {
    expect(revisedTimes(workout, { ...fields, end: '' })).toBeNull()
  })
})

describe('isFinishedSpan', () => {
  const now = new Date(2026, 11, 12, 20)
  it('wants an end after the start and not still to come', () => {
    const at = (hour: number) => new Date(2026, 11, 12, hour)
    expect(isFinishedSpan(at(18), at(19), now)).toBe(true)
    expect(isFinishedSpan(at(19), at(19), now)).toBe(false)
    expect(isFinishedSpan(at(19), at(21), now)).toBe(false)
  })
})

describe('movedSetTime', () => {
  it('moves with the start and stays inside the workout', () => {
    const to = {
      startedAt: new Date(2026, 11, 10, 18, 0, 20),
      endedAt: new Date(2026, 11, 10, 18, 5),
    }
    expect(movedSetTime(new Date(2026, 11, 12, 18, 3, 20), workout, to)).toEqual(
      new Date(2026, 11, 10, 18, 3, 20),
    )
    expect(movedSetTime(new Date(2026, 11, 12, 18, 40), workout, to)).toEqual(to.endedAt)
  })
})

const before = [set('a'), set('b', { setNo: 2 }), set('c', { setNo: 3 })]
const times = { startedAt: workout.startedAt, endedAt: workout.endedAt! }

describe('liftRevision', () => {
  it('is null when nothing differs', () => {
    expect(liftRevision(workout, before, { name: ' Push day ', ...times, sets: before })).toBeNull()
  })

  it('sends only the sets that changed or are new, and the ones taken out', () => {
    const added = set('d', { exerciseId: 'dip', weightKg: 0 })
    const revision = liftRevision(workout, before, {
      name: 'Push',
      ...times,
      sets: [before[0]!, { ...before[1]!, reps: 6 }, added],
    })
    expect(revision).toEqual({
      workoutId: 'w1',
      name: 'Push',
      ...times,
      sets: [
        {
          id: 'b',
          exerciseId: 'bench',
          reps: 6,
          weightKg: 60,
          durationSeconds: null,
          effort: null,
        },
        { id: 'd', exerciseId: 'dip', reps: 8, weightKg: 0, durationSeconds: null, effort: null },
      ],
      removedSetIds: ['c'],
    })
    expect(liftRevisionSchema.safeParse(revision).success).toBe(true)
    expect(liftRevisionSchema.safeParse({ ...revision, name: ' ' }).success).toBe(false)
  })
})

describe('newLiftSet', () => {
  const blank = { id: 'n', workoutId: 'w1', setNo: 4, doneAt: workout.endedAt! }
  const exercise = { id: 'bench', name: 'Bench press', equipment: 'barbell' as const }

  it('copies the set before it', () => {
    expect(newLiftSet(blank, exercise, set('a', { weightKg: 65, reps: 5 }))).toEqual({
      ...blank,
      exerciseId: 'bench',
      weightKg: 65,
      reps: 5,
    })
  })

  it('copies the added weight of a hold, but never how hard it was', () => {
    const plank = { ...exercise, equipment: 'bodyweight' as const, measure: 'time' as const }
    const before = set('a', { weightKg: 10, reps: 0, durationSeconds: 40, effort: 'hard' })
    const copy = newLiftSet(blank, plank, before)
    expect(copy).toMatchObject({ weightKg: 10, durationSeconds: 40 })
    expect(copy).not.toHaveProperty('effort')
  })

  it('counts a changed effort as a change', () => {
    const sets = [{ ...before[0]!, effort: 'hard' as const }, before[1]!, before[2]!]
    expect(liftRevision(workout, before, { name: 'Push day', ...times, sets })?.sets).toMatchObject(
      [{ id: 'a', effort: 'hard' }],
    )
  })

  it('starts from something sensible with nothing to copy', () => {
    expect(newLiftSet(blank, exercise, null)).toMatchObject({ weightKg: 0, reps: 8 })
    expect(newLiftSet(blank, { ...exercise, measure: 'time' }, null)).toMatchObject({
      weightKg: 0,
      reps: 0,
      durationSeconds: 30,
    })
  })
})
