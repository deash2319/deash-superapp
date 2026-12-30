import { describe, expect, it, vi } from 'vitest'
import { exerciseFromLibrary } from '../domain/fitness-exercise.entity'
import type { Workout } from '../domain/fitness-workout.entity'
import { estimateCalories } from './fitness-estimate-calories.use-case'
import { createMemoryFitnessRepositories } from './fitness-rows.memory-repository'
import type { FitnessCoach } from './fitness.ports'

const NOW = new Date(2026, 11, 12, 20)

const workout = (id: string, personId: string): Workout => ({
  id,
  personId,
  kind: 'lift',
  name: 'Push day',
  routineDayId: null,
  startedAt: new Date(2026, 11, 12, 18),
  endedAt: new Date(2026, 11, 12, 19),
  note: '',
  calories: { kcal: 360, source: 'formula' },
})

const set = (id: string, workoutId: string, reps: number, weightKg: number) => ({
  id,
  workoutId,
  exerciseId: 'bench',
  setNo: Number(id.slice(1)),
  reps,
  weightKg,
  doneAt: new Date(2026, 11, 12, 18, 30),
})

const setup = (reply: Awaited<ReturnType<FitnessCoach['estimateCalories']>>) => {
  const repos = createMemoryFitnessRepositories({
    exercises: [exerciseFromLibrary('bench_press', 'bench')],
    workouts: [workout('w1', 'p1'), workout('w2', 'p2')],
    liftSets: [
      set('s1', 'w1', 8, 60),
      set('s2', 'w1', 6, 62.5),
      { ...set('s3', 'w2', 6, 62.5), effort: 'hard' as const, doneAt: new Date(2026, 11, 1) },
    ],
    bodyWeights: [
      { id: 'b1', personId: 'p1', weightKg: 72.4, measuredOn: '2026-12-12' },
      { id: 'b3', personId: 'p1', weightKg: 65, measuredOn: '2027-02-01' },
      { id: 'b2', personId: 'p2', weightKg: 90, measuredOn: '2026-12-12' },
    ],
  })
  const coach: FitnessCoach = {
    draftRoutine: vi.fn(),
    planToday: vi.fn(),
    formTips: vi.fn(),
    estimateCalories: vi.fn(async () => reply),
  }
  const run = estimateCalories({
    ...repos,
    coach,
    personId: 'p1',
    newId: () => 'x',
    now: () => NOW,
  })
  return { run, coach, repos }
}

describe('estimateCalories', () => {
  it('sends a summary of the workout and saves the figure as the coach’s', async () => {
    const { run, coach, repos } = setup({ ok: true, value: { kcal: 410, note: 'Heavy pressing.' } })
    const result = await run('w1')
    expect(result.ok && result.value.note).toBe('Heavy pressing.')
    expect(vi.mocked(coach.estimateCalories).mock.calls[0]?.[0]).toEqual({
      kind: 'lift',
      minutes: 60,
      bodyWeightKg: 72.4,
      lifts: [
        {
          name: 'Bench press',
          isBodyweight: false,
          sets: [
            {
              kg: 60,
              reps: 8,
              heldSeconds: null,
              effort: null,
              effortFrom: null,
              minutesSinceLastSet: null,
            },
            // The other person's set at this weight was hard; theirs says nothing about yours.
            {
              kg: 62.5,
              reps: 6,
              heldSeconds: null,
              effort: null,
              effortFrom: null,
              minutesSinceLastSet: 0,
            },
          ],
        },
      ],
      cardio: [],
    })
    expect((await repos.workouts.findById('w1'))?.calories).toEqual({ kcal: 410, source: 'ai' })
  })

  it("refuses someone else's workout", async () => {
    expect(await setup({ ok: true, value: { kcal: 1, note: '' } }).run('w2')).toEqual({
      ok: false,
      error: 'not-found',
    })
  })

  it('keeps the old figure when the coach cannot answer or answers out of range', async () => {
    const busy = setup({ ok: false, error: 'coach-busy' })
    expect(await busy.run('w1')).toEqual({ ok: false, error: 'coach-busy' })
    expect((await busy.repos.workouts.findById('w1'))?.calories?.kcal).toBe(360)
    const wild = setup({ ok: true, value: { kcal: 99_999, note: '' } })
    expect(await wild.run('w1')).toEqual({ ok: false, error: 'coach-failed' })
  })
})
