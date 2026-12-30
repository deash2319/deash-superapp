import { describe, expect, it } from 'vitest'
import { exerciseFromLibrary } from '../domain/fitness-exercise.entity'
import type { LiftRevision } from '../domain/fitness-revision.entity'
import type { Workout } from '../domain/fitness-workout.entity'
import { reviseLifting } from './fitness-revise-lifting.use-case'
import { createMemoryFitnessRepositories } from './fitness-rows.memory-repository'

const NOW = new Date(2026, 11, 12, 20)
const workout: Workout = {
  id: 'w1',
  personId: 'p1',
  kind: 'lift',
  name: 'Push day',
  routineDayId: null,
  startedAt: new Date(2026, 11, 12, 18),
  endedAt: new Date(2026, 11, 12, 19),
  note: '',
  calories: { kcal: 300, source: 'formula' },
}
const row = (id: string, workoutId: string, setNo: number) => ({
  id,
  workoutId,
  exerciseId: 'bench',
  setNo,
  reps: 8,
  weightKg: 60,
  doneAt: new Date(2026, 11, 12, 18, setNo * 5),
})
const revision: LiftRevision = {
  workoutId: 'w1',
  name: 'Push day',
  startedAt: workout.startedAt,
  endedAt: workout.endedAt!,
  sets: [],
  removedSetIds: [],
}

const revise = async (change: Partial<LiftRevision>, saved: Partial<Workout> = {}) => {
  const repos = createMemoryFitnessRepositories({
    exercises: [exerciseFromLibrary('bench_press', 'bench'), exerciseFromLibrary('dip', 'dip')],
    workouts: [
      { ...workout, ...saved },
      { ...workout, id: 'w2' },
    ],
    liftSets: [row('a', 'w1', 1), row('b', 'w1', 2), row('z', 'w2', 1)],
    bodyWeights: [{ id: 'b1', personId: 'p1', measuredOn: '2026-12-10', weightKg: 60 }],
  })
  const run = reviseLifting({ ...repos, personId: 'p1', newId: () => 'x', now: () => NOW })
  const result = await run({ ...revision, ...change })
  const sets = (await repos.liftSets.list()).filter((set) => set.workoutId === 'w1')
  return { result, sets, workout: await repos.workouts.findById('w1') }
}

describe('reviseLifting', () => {
  it('changes, adds and removes sets of a finished workout', async () => {
    const { sets } = await revise({
      sets: [
        { id: 'a', exerciseId: 'bench', reps: 6, weightKg: 65 },
        { id: 'n', exerciseId: 'dip', reps: 10, weightKg: 0 },
      ],
      removedSetIds: ['b'],
    })
    expect(sets).toEqual([
      { ...row('a', 'w1', 1), reps: 6, weightKg: 65 },
      {
        id: 'n',
        workoutId: 'w1',
        exerciseId: 'dip',
        setNo: 1,
        reps: 10,
        weightKg: 0,
        doneAt: workout.endedAt,
      },
    ])
  })

  it('numbers new sets after the ones already there', async () => {
    const added = (id: string) => ({ id, exerciseId: 'bench', reps: 8, weightKg: 60 })
    const { sets } = await revise({ sets: [added('n'), added('o')] })
    expect(sets.map((set) => set.setNo)).toEqual([1, 2, 3, 4])
  })

  it('leaves the calories alone when only the name or the sets change', async () => {
    const { workout: saved } = await revise({ name: 'Chest', removedSetIds: ['b'] })
    expect(saved).toMatchObject({ name: 'Chest', calories: { kcal: 300, source: 'formula' } })
  })

  it('works a formula figure out again for another length, and moves the sets along', async () => {
    const day = (hour: number, minute = 0) => new Date(2026, 11, 11, hour, minute)
    const { workout: saved, sets } = await revise({ startedAt: day(10), endedAt: day(12) })
    // MET 3.5 less resting, 60 kg, two hours.
    expect(saved).toMatchObject({
      startedAt: day(10),
      endedAt: day(12),
      calories: { kcal: 300, source: 'formula' },
    })
    expect(sets.map((set) => set.doneAt)).toEqual([day(10, 5), day(10, 10)])
  })

  it('works a formula figure out again when the sets turn out harder', async () => {
    const hard = { exerciseId: 'bench', reps: 8, weightKg: 60, effort: 'hard' as const }
    const { workout: saved, sets } = await revise(
      {
        sets: [
          { ...hard, id: 'a' },
          { ...hard, id: 'b' },
        ],
      },
      { calories: { kcal: 150, source: 'formula' } },
    )
    expect(sets.map((set) => set.effort)).toEqual(['hard', 'hard'])
    expect(saved?.calories).toEqual({ kcal: 300, source: 'formula' })
  })

  it('never writes over a figure typed in or from the coach', async () => {
    const shorter = { endedAt: new Date(2026, 11, 12, 18, 30) }
    for (const source of ['manual', 'ai'] as const) {
      const { workout: saved } = await revise(shorter, { calories: { kcal: 410, source } })
      expect(saved?.calories).toEqual({ kcal: 410, source })
    }
  })

  it('refuses what is not a finished workout of yours, or does not fit it', async () => {
    const fails = async (change: Partial<LiftRevision>, saved?: Partial<Workout>) => {
      const { result } = await revise(change, saved)
      return result.ok ? null : result.error
    }
    expect(await fails({}, { personId: 'p2' })).toBe('not-found')
    expect(await fails({}, { endedAt: null })).toBe('workout-open')
    expect(await fails({}, { kind: 'cardio' })).toBe('invalid-input')
    expect(await fails({ endedAt: new Date(2026, 11, 12, 17) })).toBe('invalid-input')
    expect(await fails({ endedAt: new Date(2026, 11, 12, 23) })).toBe('invalid-input')
    expect(await fails({ removedSetIds: ['z'] })).toBe('not-found')
    const theirs = { id: 'z', exerciseId: 'bench', reps: 1, weightKg: 1 }
    expect(await fails({ sets: [theirs] })).toBe('invalid-input')
    expect(await fails({ sets: [{ ...theirs, id: 'n', exerciseId: 'gone' }] })).toBe('not-found')
  })
})
