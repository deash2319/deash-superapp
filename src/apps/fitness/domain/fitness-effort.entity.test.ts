import { describe, expect, it } from 'vitest'
import type { SetEffort } from './fitness.constants'
import { effortFromBefore, knownEfforts } from './fitness-effort.entity'
import type { LiftSet } from './fitness-workout.entity'

const set = (id: string, day: number, rest: Partial<LiftSet> = {}): LiftSet => ({
  id,
  workoutId: `w${day}`,
  exerciseId: 'bench',
  setNo: 1,
  reps: 8,
  weightKg: 60,
  doneAt: new Date(2026, 11, day, 18),
  ...rest,
})
const rated = (id: string, day: number, effort: SetEffort, rest: Partial<LiftSet> = {}) =>
  set(id, day, { effort, ...rest })

describe('effortFromBefore', () => {
  it('takes the newest earlier set at the same weight with about as many reps', () => {
    const history = [
      rated('a', 1, 'easy'),
      rated('b', 5, 'hard'),
      rated('later', 20, 'easy'),
      rated('other', 6, 'easy', { weightKg: 65 }),
      rated('many', 7, 'easy', { reps: 12 }),
      rated('row', 8, 'easy', { exerciseId: 'row' }),
      set('blank', 9),
    ]
    expect(effortFromBefore(set('now', 12), history)).toBe('hard')
    expect(effortFromBefore(set('now', 12, { reps: 6 }), history)).toBe('hard')
  })

  it('knows nothing without one', () => {
    expect(effortFromBefore(set('now', 12), [rated('x', 1, 'easy', { weightKg: 50 })])).toBeNull()
  })

  it('compares holds by their seconds', () => {
    const hold = { reps: 0, weightKg: 0 }
    const history = [rated('h', 1, 'hard', { ...hold, durationSeconds: 50 })]
    expect(effortFromBefore(set('n', 2, { ...hold, durationSeconds: 45 }), history)).toBe('hard')
    expect(effortFromBefore(set('n', 2, { ...hold, durationSeconds: 20 }), history)).toBeNull()
  })
})

describe('knownEfforts', () => {
  it('uses what was said, else what is known from before, and leaves out the rest', () => {
    const history = [rated('old', 1, 'hard')]
    const today = [set('a', 12), rated('b', 12, 'easy'), set('c', 12, { weightKg: 20 })]
    expect(knownEfforts(today, [...history, ...today])).toEqual(['hard', 'easy'])
  })
})
