import { describe, expect, it } from 'vitest'
import {
  cardioInputSchema,
  formatDuration,
  isThisWeek,
  paceSecondsPerKm,
  startOfWeek,
  topSet,
  workoutMinutes,
  type LiftSet,
  type Workout,
} from './fitness-workout.entity'

const set = (setNo: number, weightKg: number, reps: number): LiftSet => ({
  id: `s${setNo}`,
  workoutId: 'w1',
  exerciseId: 'bench',
  setNo,
  reps,
  weightKg,
  doneAt: new Date(2026, 11, 12, 18, setNo),
})

const workout: Workout = {
  id: 'w1',
  personId: 'p1',
  kind: 'lift',
  name: 'Push day',
  routineDayId: null,
  startedAt: new Date(2026, 11, 12, 18, 0),
  endedAt: null,
  note: '',
  calories: null,
}

describe('topSet', () => {
  it('picks the heaviest set, then the most reps at that weight', () => {
    expect(topSet([set(1, 60, 8), set(2, 62.5, 6), set(3, 62.5, 7)])?.id).toBe('s3')
  })

  it('is null with no sets', () => {
    expect(topSet([])).toBeNull()
  })
})

describe('workoutMinutes', () => {
  it('counts to now while open and to the end once done', () => {
    expect(workoutMinutes(workout, new Date(2026, 11, 12, 18, 45))).toBe(45)
    const done = { ...workout, endedAt: new Date(2026, 11, 12, 19, 10) }
    expect(workoutMinutes(done, new Date(2026, 11, 13))).toBe(70)
  })
})

describe('cardio', () => {
  it('gives the design pace for 3.0 km in 20:10', () => {
    expect(paceSecondsPerKm({ durationSeconds: 1210, distanceMeters: 3000 })).toBe(403)
    expect(formatDuration(403)).toBe('6:43')
  })

  it('has no pace without a distance', () => {
    expect(paceSecondsPerKm({ durationSeconds: 1200, distanceMeters: null })).toBeNull()
  })

  it('formats hours', () => {
    expect(formatDuration(3725)).toBe('1:02:05')
  })

  it('validates an entry', () => {
    const entry = {
      activity: 'run',
      durationSeconds: 1210,
      distanceMeters: 3000,
      avgHeartRate: null,
      note: '',
    }
    expect(cardioInputSchema.safeParse(entry).success).toBe(true)
    expect(cardioInputSchema.safeParse({ ...entry, activity: 'teleport' }).success).toBe(false)
    expect(cardioInputSchema.safeParse({ ...entry, durationSeconds: 10 }).success).toBe(false)
  })
})

describe('weeks', () => {
  it('starts the week on Monday', () => {
    // 12 Dec 2026 is a Saturday.
    expect(startOfWeek(new Date(2026, 11, 12, 20))).toEqual(new Date(2026, 11, 7))
    expect(startOfWeek(new Date(2026, 11, 13))).toEqual(new Date(2026, 11, 7))
    expect(startOfWeek(new Date(2026, 11, 14))).toEqual(new Date(2026, 11, 14))
  })

  it('knows what falls in this week', () => {
    const now = new Date(2026, 11, 12)
    expect(isThisWeek(new Date(2026, 11, 7, 6), now)).toBe(true)
    expect(isThisWeek(new Date(2026, 11, 6, 23), now)).toBe(false)
    expect(isThisWeek(new Date(2026, 11, 14), now)).toBe(false)
  })
})
