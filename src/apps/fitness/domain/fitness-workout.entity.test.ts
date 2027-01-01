import { describe, expect, it } from 'vitest'
import {
  cardioInputSchema,
  cardioName,
  describeCardio,
  formatDuration,
  isThisWeek,
  likelyEnd,
  paceSecondsPerKm,
  startOfWeek,
  setText,
  topSet,
  liftSetInputSchema,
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

  it('goes by added weight, then time, for a hold', () => {
    const hold = (n: number, kg: number, durationSeconds: number) => ({
      ...set(n, kg, 0),
      durationSeconds,
    })
    expect(topSet([hold(1, 0, 90), hold(2, 10, 40), hold(3, 10, 50)])?.id).toBe('s3')
  })

  it('is null with no sets', () => {
    expect(topSet([])).toBeNull()
  })
})

describe('setText', () => {
  it('says added weight for bodyweight exercises and holds', () => {
    expect(setText(set(1, 60, 8))).toBe('60 × 8')
    expect(setText(set(1, 0, 8), true)).toBe('8 reps')
    expect(setText(set(1, 0, 1), true)).toBe('1 rep')
    expect(setText(set(1, 10, 8), true)).toBe('+10 kg × 8')
    expect(setText({ ...set(1, 0, 0), durationSeconds: 45 }, true)).toBe('45 s')
    expect(setText({ ...set(1, 10, 0), durationSeconds: 90 }, true)).toBe('+10 kg · 1:30')
  })
})

describe('likelyEnd', () => {
  const now = new Date(2026, 11, 13, 10)

  it('is the last set of the workout', () => {
    const other = { ...set(9, 60, 8), workoutId: 'w2', doneAt: new Date(2026, 11, 13, 9) }
    expect(likelyEnd(workout, [set(3, 60, 8), set(30, 60, 8), other], now)).toEqual(
      new Date(2026, 11, 12, 18, 30),
    )
  })

  it('is now with no sets logged', () => {
    expect(likelyEnd(workout, [], now)).toEqual(now)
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
      intensity: 'moderate',
      note: '',
    }
    expect(cardioInputSchema.safeParse(entry).success).toBe(true)
    expect(cardioInputSchema.safeParse({ ...entry, intensity: 'brutal' }).success).toBe(false)
    expect(cardioInputSchema.safeParse({ ...entry, activity: 'teleport' }).success).toBe(false)
    expect(cardioInputSchema.safeParse({ ...entry, durationSeconds: 10 }).success).toBe(false)
  })

  const accepts = (entry: object) =>
    cardioInputSchema.safeParse({
      durationSeconds: 1800,
      distanceMeters: null,
      avgHeartRate: null,
      intensity: 'easy',
      note: '',
      ...entry,
    }).success

  it('takes a distance for the activities that have one, and only those', () => {
    expect(accepts({ activity: 'swim', distanceMeters: 1200 })).toBe(true)
    expect(accepts({ activity: 'swim' })).toBe(false)
    expect(accepts({ activity: 'hiit' })).toBe(true)
    expect(accepts({ activity: 'hiit', distanceMeters: 1200 })).toBe(false)
  })

  it('asks a dance session what it was and how much of it was dancing', () => {
    expect(accepts({ activity: 'dance', danceStyle: 'class', activePercent: 60 })).toBe(true)
    expect(accepts({ activity: 'dance' })).toBe(false)
    expect(accepts({ activity: 'dance', danceStyle: 'class', activePercent: 0 })).toBe(false)
    expect(accepts({ activity: 'hiit', danceStyle: 'class', activePercent: 60 })).toBe(false)
  })

  it('takes a share of time moving for stop-start sport, and for nothing else', () => {
    expect(accepts({ activity: 'basketball', activePercent: 60 })).toBe(true)
    expect(accepts({ activity: 'other', activePercent: 60 })).toBe(true)
    // An app opened before the change still saves without one.
    expect(accepts({ activity: 'other' })).toBe(true)
    expect(accepts({ activity: 'basketball', activePercent: 5 })).toBe(false)
    expect(accepts({ activity: 'basketball', danceStyle: 'class', activePercent: 60 })).toBe(false)
    expect(accepts({ activity: 'hiit', activePercent: 60 })).toBe(false)
  })

  it('names a dance by its type and everything else by its activity', () => {
    expect(cardioName({ activity: 'dance', danceStyle: 'choreography' })).toBe(
      'Dance: choreography',
    )
    expect(cardioName({ activity: 'dance', danceStyle: 'other' })).toBe('Dance')
    expect(cardioName({ activity: 'run' })).toBe('Run')
  })

  it('describes a session in the units it is done in', () => {
    const entry = { id: 'c', workoutId: 'w', avgHeartRate: null }
    expect(
      describeCardio({
        ...entry,
        activity: 'run',
        durationSeconds: 1210,
        distanceMeters: 3000,
        avgHeartRate: 158,
        intensity: 'hard',
      }),
    ).toBe('20:10 · 3 km · 6:43 /km · Hard · 158 bpm')
    expect(
      describeCardio({
        ...entry,
        activity: 'swim',
        durationSeconds: 1800,
        distanceMeters: 1200,
      }),
    ).toBe('30:00 · 1,200 m · 2:30 /100 m')
    expect(
      describeCardio({
        ...entry,
        activity: 'dance',
        durationSeconds: 3600,
        distanceMeters: null,
        intensity: 'moderate',
        danceStyle: 'class',
        activePercent: 60,
      }),
    ).toBe('1:00:00 · Moderate · dancing 60%')
    const game = {
      ...entry,
      activity: 'basketball' as const,
      durationSeconds: 14_400,
      distanceMeters: null,
      intensity: 'hard' as const,
    }
    expect(describeCardio({ ...game, activePercent: 60 })).toBe('4:00:00 · Hard · moving 60%')
    expect(describeCardio({ ...game, activePercent: 100 })).toBe('4:00:00 · Hard')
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

describe('holds', () => {
  const hold = (setNo: number, durationSeconds: number): LiftSet => ({
    ...set(setNo, 0, 0),
    durationSeconds,
  })

  it('takes the longest hold as the top set', () => {
    expect(topSet([hold(1, 40), hold(2, 75), hold(3, 60)])?.setNo).toBe(2)
  })

  it('words a set as seconds held, or weight and reps', () => {
    expect(setText(hold(1, 45))).toBe('45 s')
    expect(setText(hold(1, 90))).toBe('1:30')
    expect(setText(set(1, 60, 8))).toBe('60 × 8')
  })

  it('takes a hold of a second up to an hour', () => {
    const input = { exerciseId: 'e', reps: 0, weightKg: 0 }
    expect(liftSetInputSchema.safeParse({ ...input, durationSeconds: 45 }).success).toBe(true)
    expect(liftSetInputSchema.safeParse({ ...input, durationSeconds: 0 }).success).toBe(false)
    expect(liftSetInputSchema.safeParse({ ...input, durationSeconds: 3601 }).success).toBe(false)
  })
})
