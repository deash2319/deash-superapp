import { describe, expect, it } from 'vitest'
import type { LiftSet } from './fitness-workout.entity'
import {
  applySetChanges,
  changedSetId,
  nextSetNo,
  queueSetChange,
  setChangesSchema,
  stepPast,
  type SetChange,
} from './fitness-set-queue.entity'

const set = (id: string, setNo = 1, overrides: Partial<LiftSet> = {}): LiftSet => ({
  id,
  workoutId: 'w1',
  exerciseId: 'bench',
  setNo,
  weightKg: 60,
  reps: 8,
  doneAt: new Date('2026-12-15T12:00:00Z'),
  ...overrides,
})

describe('queueSetChange', () => {
  it('folds a change to a set not sent yet into the set it will log', () => {
    const queue = queueSetChange([{ kind: 'log', set: set('a') }], {
      kind: 'update',
      id: 'a',
      weightKg: 62.5,
      reps: 6,
    })
    expect(queue).toEqual([{ kind: 'log', set: set('a', 1, { weightKg: 62.5, reps: 6 }) }])
  })

  it('drops a set not sent yet when it is deleted', () => {
    const queue: SetChange[] = [
      { kind: 'log', set: set('a') },
      { kind: 'log', set: set('b', 2) },
    ]
    expect(queueSetChange(queue, { kind: 'delete', id: 'a' })).toEqual([
      { kind: 'log', set: set('b', 2) },
    ])
  })

  it('keeps one change per saved set: the latest', () => {
    const first = queueSetChange([], { kind: 'update', id: 's', weightKg: 50, reps: 5 })
    expect(queueSetChange(first, { kind: 'update', id: 's', weightKg: 55, reps: 5 })).toEqual([
      { kind: 'update', id: 's', weightKg: 55, reps: 5 },
    ])
    expect(queueSetChange(first, { kind: 'delete', id: 's' })).toEqual([
      { kind: 'delete', id: 's' },
    ])
  })
})

describe('applySetChanges', () => {
  it('shows logged, changed and deleted sets at once', () => {
    const shown = applySetChanges(
      [set('saved'), set('gone', 2)],
      [
        { kind: 'update', id: 'saved', weightKg: 65, reps: 8 },
        { kind: 'delete', id: 'gone' },
        { kind: 'log', set: set('new', 3) },
      ],
    )
    expect(shown.map(({ id, weightKg }) => [id, weightKg])).toEqual([
      ['saved', 65],
      ['new', 60],
    ])
  })

  it('does not double a set that is already saved', () => {
    expect(applySetChanges([set('a')], [{ kind: 'log', set: set('a') }])).toHaveLength(1)
  })
})

describe('nextSetNo', () => {
  it('counts on from the highest set of that exercise in that workout', () => {
    const sets = [
      set('a', 1),
      set('b', 2),
      set('c', 5, { exerciseId: 'row' }),
      set('d', 9, { workoutId: 'w0' }),
    ]
    expect(nextSetNo(sets, 'w1', 'bench')).toBe(3)
    expect(nextSetNo(sets, 'w1', 'squat')).toBe(1)
  })
})

describe('setChangesSchema', () => {
  it('reads a stored queue back, dates included, and refuses a broken one', () => {
    const stored = JSON.parse(JSON.stringify([{ kind: 'log', set: set('a') }]))
    expect(setChangesSchema.parse(stored)).toEqual([{ kind: 'log', set: set('a') }])
    expect(
      setChangesSchema.safeParse([{ kind: 'update', id: 'a', weightKg: -1, reps: 1 }]).success,
    ).toBe(false)
  })
})

describe('holds', () => {
  it('carries the seconds of a hold through the queue and onto the set', () => {
    const queue = queueSetChange([{ kind: 'log', set: set('h', 1, { durationSeconds: 30 }) }], {
      kind: 'update',
      id: 'h',
      weightKg: 0,
      reps: 0,
      durationSeconds: 45,
    })
    expect(applySetChanges([], queue)[0]).toMatchObject({ durationSeconds: 45 })
    expect(setChangesSchema.parse(JSON.parse(JSON.stringify(queue)))).toEqual(queue)
  })

  it("keeps a saved set's other numbers when a change has no seconds", () => {
    const saved = set('s', 1)
    const queue: SetChange[] = [{ kind: 'update', id: 's', weightKg: 65, reps: 5 }]
    expect(applySetChanges([saved], queue)[0]).not.toHaveProperty('durationSeconds')
  })
})

describe('effort', () => {
  it('travels with a logged set, and changes or clears with an update', () => {
    const logged = queueSetChange([{ kind: 'log', set: set('e', 1, { effort: 'easy' }) }], {
      kind: 'update',
      id: 'e',
      weightKg: 60,
      reps: 8,
      effort: 'hard',
    })
    expect(applySetChanges([], logged)[0]?.effort).toBe('hard')
    expect(setChangesSchema.parse(JSON.parse(JSON.stringify(logged)))).toEqual(logged)
    const cleared: SetChange[] = [{ kind: 'update', id: 'e', weightKg: 60, reps: 8, effort: null }]
    expect(applySetChanges([set('e', 1, { effort: 'easy' })], cleared)[0]?.effort).toBeNull()
  })
})

describe('stepPast', () => {
  it('moves everything about the first set behind the others, in order', () => {
    const log = (id: string): SetChange => ({ kind: 'log', set: set(id) })
    const update: SetChange = { kind: 'update', id: 'a', weightKg: 70, reps: 5 }
    expect(stepPast([log('a'), log('b'), update, log('c')])).toEqual([
      log('b'),
      log('c'),
      log('a'),
      update,
    ])
    expect(stepPast([])).toEqual([])
  })
})

it('names the set a change is about', () => {
  expect(changedSetId({ kind: 'log', set: set('a') })).toBe('a')
  expect(changedSetId({ kind: 'delete', id: 'b' })).toBe('b')
})
