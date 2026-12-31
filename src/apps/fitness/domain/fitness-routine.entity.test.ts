import { describe, expect, it } from 'vitest'
import {
  findRoutineDay,
  nextRoutineDay,
  routineRequestSchema,
  routineSchema,
  routineWeek,
  type Routine,
  routinesOn,
} from './fitness-routine.entity'
import type { Workout } from './fitness-workout.entity'

const routine: Routine = {
  id: 'r1',
  personId: 'p1',
  name: 'Push pull legs',
  goal: 'muscle',
  daysPerWeek: 3,
  startedOn: '2026-11-04',
  madeBy: 'manual',
  summary: '',
  isActive: true,
  days: [
    { id: 'push', name: 'Push day', exercises: [] },
    { id: 'pull', name: 'Pull day', exercises: [] },
    { id: 'legs', name: 'Leg day', exercises: [] },
  ],
}

const workout = (id: string, routineDayId: string | null, day: number): Workout => ({
  id,
  personId: 'p1',
  kind: 'lift',
  name: '',
  routineDayId,
  startedAt: new Date(2026, 11, day, 18),
  endedAt: new Date(2026, 11, day, 19),
  note: '',
  calories: null,
})

describe('routineWeek', () => {
  it('counts weeks from the Monday of the start', () => {
    // Started Wed 4 Nov; Sat 12 Dec is in the sixth week, as in the design.
    expect(routineWeek(routine, new Date(2026, 11, 12))).toBe(6)
    expect(routineWeek(routine, new Date(2026, 10, 2))).toBe(1)
  })

  it('never goes below week 1', () => {
    expect(routineWeek(routine, new Date(2026, 9, 1))).toBe(1)
  })
})

describe('nextRoutineDay', () => {
  it('starts with the first day', () => {
    expect(nextRoutineDay(routine, [])?.id).toBe('push')
  })

  it('follows the latest routine workout and wraps around', () => {
    expect(nextRoutineDay(routine, [workout('a', 'push', 8), workout('b', 'pull', 10)])?.id).toBe(
      'legs',
    )
    expect(nextRoutineDay(routine, [workout('a', 'legs', 10)])?.id).toBe('push')
  })

  it('ignores workouts from other routines and cardio', () => {
    expect(nextRoutineDay(routine, [workout('a', 'push', 8), workout('b', 'old', 10)])?.id).toBe(
      'pull',
    )
    expect(nextRoutineDay(routine, [workout('a', 'push', 8), workout('c', null, 11)])?.id).toBe(
      'pull',
    )
  })
})

describe('findRoutineDay', () => {
  it('finds a day or gives null', () => {
    expect(findRoutineDay(routine, 'legs')?.name).toBe('Leg day')
    expect(findRoutineDay(routine, 'x')).toBeNull()
    expect(findRoutineDay(null, 'legs')).toBeNull()
  })
})

describe('routineRequestSchema', () => {
  it('accepts a sensible request', () => {
    const request = { goal: 'strength', daysPerWeek: 4, minutesPerSession: 60, note: '' }
    expect(routineRequestSchema.safeParse(request).success).toBe(true)
    expect(routineRequestSchema.safeParse({ ...request, daysPerWeek: 9 }).success).toBe(false)
    expect(routineRequestSchema.safeParse({ ...request, goal: 'bulk' }).success).toBe(false)
  })
})

describe('routineSchema', () => {
  const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
  const lift = {
    id: uuid(3),
    exerciseId: uuid(4),
    sets: 3,
    repsLow: 6,
    repsHigh: 8,
    targetKg: 57.5,
    restSeconds: 150,
    note: '',
  }
  const day = { id: uuid(2), name: 'Push day', exercises: [lift] }
  const saved: Routine = { ...routine, id: uuid(1), days: [day] }

  it('accepts a routine the database can hold', () => {
    expect(routineSchema.parse(saved)).toEqual(saved)
  })

  it('refuses ids that are not database ids, and reps that run backwards', () => {
    expect(routineSchema.safeParse({ ...saved, id: 'r1' }).success).toBe(false)
    const backwards = { ...day, exercises: [{ ...lift, repsLow: 10, repsHigh: 8 }] }
    expect(routineSchema.safeParse({ ...saved, days: [backwards] }).success).toBe(false)
  })
})

describe('routinesOn', () => {
  const plan = (id: string, startedOn: string, isActive: boolean, days = 3): Routine => ({
    id,
    personId: 'p1',
    name: id,
    goal: 'muscle',
    daysPerWeek: days,
    startedOn,
    madeBy: 'ai',
    summary: '',
    isActive,
    days: Array.from({ length: days }, (_, index) => ({
      id: `${id}-${index}`,
      name: `Day ${index}`,
      exercises: [],
    })),
  })
  const all = [
    plan('older', '2026-11-01', false),
    plan('old', '2026-12-01', false),
    plan('one-off', '2026-12-29', false, 1),
    plan('new', '2027-01-04', true),
  ]

  it('keeps the plan being replaced until the new one starts', () => {
    const before = routinesOn(all, '2027-01-03')
    expect([before.current?.id, before.upcoming?.id]).toEqual(['old', 'new'])
    const after = routinesOn(all, '2027-01-04')
    expect([after.current?.id, after.upcoming]).toEqual(['new', null])
  })

  it('starts at once when there is nothing to carry on with', () => {
    expect(routinesOn([plan('new', '2027-01-04', true)], '2026-12-30').current?.id).toBe('new')
    expect(routinesOn([], '2026-12-30')).toEqual({ current: null, upcoming: null })
  })
})
