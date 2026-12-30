import { describe, expect, it } from 'vitest'
import {
  bestLines,
  recordText,
  threeRepBest,
  threeRepHistory,
  threeRepMaxes,
} from './fitness-bests.entity'
import { exerciseFromLibrary } from './fitness-exercise.entity'
import type { RepMax } from './fitness-rep-max.entity'
import type { LiftSet, Workout } from './fitness-workout.entity'

const bench = exerciseFromLibrary('bench_press', 'bench')
const pullUp = exerciseFromLibrary('pull_up', 'pull')
const plank = exerciseFromLibrary('plank', 'plank')

const set = (
  day: number,
  weightKg: number,
  reps: number,
  rest: Partial<LiftSet> = {},
): LiftSet => ({
  id: `${day}-${weightKg}-${reps}-${rest.durationSeconds ?? 0}`,
  workoutId: `w${day}`,
  exerciseId: 'bench',
  setNo: 1,
  reps,
  weightKg,
  doneAt: new Date(2026, 11, day, 18),
  ...rest,
})
const typed = (weightKg: number, reps: number, testedOn = '2026-12-01'): RepMax => ({
  id: 'm1',
  personId: 'p1',
  exerciseId: 'bench',
  reps,
  weightKg,
  testedOn,
})

describe('threeRepBest', () => {
  it('is the heaviest set of three or more reps, and an estimate that counts longer sets', () => {
    const best = threeRepBest('bench', [set(1, 70, 3), set(3, 65, 8), set(5, 80, 1)], [])
    expect(best).toEqual({
      best: { weightKg: 70, on: '2026-12-01' },
      // 65 × 8 is about 82.3 for one, 74.8 for three; the single of 80 is about 72.7.
      estimateKg: 75,
      typed: null,
    })
  })

  it('counts a max typed in, and keeps it to edit', () => {
    const max = typed(75, 3, '2026-12-08')
    expect(threeRepBest('bench', [set(1, 70, 3)], [max])).toEqual({
      best: { weightKg: 75, on: '2026-12-08' },
      estimateKg: 75,
      typed: max,
    })
  })

  it('does not estimate from very long sets, and is null with nothing', () => {
    expect(threeRepBest('bench', [set(1, 40, 20)], [])).toMatchObject({
      best: { weightKg: 40 },
      estimateKg: 40,
    })
    expect(threeRepBest('bench', [set(1, 0, 20)], [])).toBeNull()
    expect(threeRepBest('bench', [], [])).toBeNull()
  })
})

describe('threeRepHistory', () => {
  it('gives each workout its best estimate, oldest first', () => {
    const workout = (day: number) =>
      ({ id: `w${day}`, startedAt: new Date(2026, 11, day) }) as Workout
    const sets = [set(1, 60, 8), set(1, 62.5, 3), set(3, 70, 3)]
    expect(
      threeRepHistory('bench', sets, [workout(3), workout(1), workout(2)]).map((p) => p.weightKg),
    ).toEqual([69, 70])
  })
})

describe('threeRepMaxes', () => {
  it('gives the coach a max from logged sets, but not for added weight or holds', () => {
    const sets = [
      set(1, 70, 3),
      set(1, 10, 5, { exerciseId: 'pull' }),
      set(1, 5, 0, { exerciseId: 'plank', durationSeconds: 60 }),
    ]
    const maxes = threeRepMaxes([bench, pullUp, plank], sets, [
      { ...typed(20, 3), exerciseId: 'pull' },
    ])
    expect([...maxes]).toEqual([['bench', { reps: 3, weightKg: 70 }]])
  })
})

describe('recordText', () => {
  const before = [set(1, 60, 8), set(1, 65, 3)]
  const say = (now: LiftSet, earlier = before, maxes: RepMax[] = [], exercise = bench) =>
    recordText(exercise, now, earlier, maxes)

  it('names a new 3-rep best', () => {
    expect(say(set(9, 67.5, 3))).toBe('New 3-rep best: 67.5 kg')
    expect(say(set(9, 67.5, 2))).toBe('')
    expect(say(set(9, 67.5, 3), before, [typed(70, 3)])).toBe('')
  })

  it('names the most reps at a weight', () => {
    expect(say(set(9, 60, 9))).toBe('Most reps at 60 kg: 9')
    expect(say(set(9, 60, 8))).toBe('')
    expect(say(set(9, 60, 9), [...before, set(2, 62.5, 10)])).toBe('')
  })

  it('stays quiet about warm-ups and the first time', () => {
    expect(say(set(9, 20, 15), [...before, set(1, 20, 10)])).toBe('')
    expect(say(set(9, 100, 3), [])).toBe('')
  })

  it('knows bodyweight exercises and holds', () => {
    const pull = (day: number, kg: number, reps: number) =>
      set(day, kg, reps, { exerciseId: 'pull' })
    expect(say(pull(9, 0, 12), [pull(1, 0, 10)], [], pullUp)).toBe('Most reps: 12')
    expect(say(pull(9, 10, 3), [pull(1, 5, 5)], [], pullUp)).toBe('New 3-rep best: +10 kg')
    const hold = (day: number, kg: number, durationSeconds: number) =>
      set(day, kg, 0, { exerciseId: 'plank', durationSeconds })
    expect(say(hold(9, 0, 90), [hold(1, 0, 60)], [], plank)).toBe('Longest hold: 1:30')
    expect(say(hold(9, 10, 50), [hold(1, 10, 45)], [], plank)).toBe(
      'Longest hold with +10 kg: 50 s',
    )
    expect(say(hold(9, 0, 50), [hold(1, 0, 60)], [], plank)).toBe('')
  })
})

describe('bestLines', () => {
  it('sums up a bodyweight exercise and a hold in words', () => {
    const mine = { exerciseId: 'pull' }
    const pull = [set(1, 0, 12, mine), set(2, 10, 3, mine), set(3, 15, 1, mine)]
    expect(bestLines(pullUp, pull)).toEqual([
      'Most reps with no added weight: 12',
      'Most added weight for 3 reps: +10 kg',
    ])
    const held = { exerciseId: 'plank' }
    const holds = [
      set(1, 0, 0, { ...held, durationSeconds: 90 }),
      set(2, 5, 0, { ...held, durationSeconds: 40 }),
    ]
    expect(bestLines(plank, holds)).toEqual(['Longest hold: 1:30', 'Longest hold with +5 kg: 40 s'])
  })
})
