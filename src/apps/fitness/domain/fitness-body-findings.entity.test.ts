import { describe, expect, it } from 'vitest'
import type { BodyMark } from './fitness-body-entry.entity'
import { bodyFindings, injuryTimeline } from './fitness-body-findings.entity'
import { exerciseFromLibrary } from './fitness-exercise.entity'
import type { Injury } from './fitness-injury.entity'
import { muscleWork } from './fitness-muscle-work.entity'
import type { CardioEntry, LiftSet, Workout } from './fitness-workout.entity'

const exercises = [
  exerciseFromLibrary('bench_press', 'bench'),
  exerciseFromLibrary('barbell_row', 'row'),
  exerciseFromLibrary('calf_raise', 'calf'),
]
const workout = (id: string, day: number): Workout => ({
  id,
  personId: 'p1',
  kind: 'lift',
  name: 'Gym',
  routineDayId: null,
  startedAt: new Date(2026, 11, day, 18),
  endedAt: new Date(2026, 11, day, 19),
  note: '',
  calories: null,
})
const lift = (workoutId: string, exerciseId: string, weightKg: number): LiftSet[] =>
  [1, 2, 3].map((setNo) => ({
    id: `${workoutId}-${exerciseId}-${setNo}`,
    workoutId,
    exerciseId,
    setNo,
    reps: 8,
    weightKg,
    doneAt: new Date(2026, 11, 1),
  }))
const workouts = [workout('b', 22), workout('a', 10)]
const sets = [
  ...lift('a', 'bench', 60),
  ...lift('b', 'bench', 60),
  ...lift('b', 'row', 50),
  ...lift('b', 'calf', 40),
]
const ankle: Injury = {
  id: 'ankle',
  personId: 'p1',
  area: 'ankle',
  side: 'right',
  level: 'avoid',
  note: '',
  startedOn: '2026-12-15',
  healedOn: null,
}
const training = { workouts, sets, exercises }
const find = (marks: BodyMark[], injuries: Injury[] = [], day = '2026-12-23') =>
  bodyFindings({ ...training, marks, injuries, work: muscleWork(training, day), day })

describe('bodyFindings', () => {
  it('finds nothing when how it feels matches the training', () => {
    expect(find([])).toEqual([])
    expect(find([{ part: 'chest', side: 'both', feeling: 'good_sore' }])).toEqual([])
  })

  it('puts what hurts and avoided areas first, and says what loaded them', () => {
    const found = find(
      [
        { part: 'quads', side: 'both', feeling: 'unworked' },
        { part: 'chest', side: 'both', feeling: 'too_sore' },
        { part: 'knee', side: 'left', feeling: 'hurts' },
      ],
      [ankle],
    )
    expect(found.map(({ kind }) => kind)).toEqual([
      'avoid_loaded',
      'hurts',
      'too_sore',
      'unworked_idle',
    ])
    expect(found[0]).toMatchObject({ done: { names: ['Calf raise'], lastDay: '2026-12-22' } })
    expect(found[2]).toMatchObject({ done: { names: ['Bench press'], sets: 3 } })
  })

  it('doesn’t ask about a pain that is already recorded on that side', () => {
    const recorded = { ...ankle, level: 'careful' as const }
    expect(find([{ part: 'ankle', side: 'right', feeling: 'hurts' }], [recorded])).toEqual([])
    expect(find([{ part: 'ankle', side: 'left', feeling: 'hurts' }], [recorded])).toHaveLength(1)
  })

  it('leaves out what an avoided area did before it was hurt, or long ago', () => {
    expect(find([], [{ ...ankle, startedOn: '2026-12-23' }])).toEqual([])
    expect(find([], [ankle], '2026-12-29')).toEqual([])
  })

  it('tells soreness from a lift aimed at a muscle from one that only helped', () => {
    expect(find([{ part: 'lower_back', side: 'both', feeling: 'too_sore' }])).toMatchObject([
      { kind: 'sore_unaimed', helped: { names: ['Barbell row'] } },
    ])
    expect(find([{ part: 'lower_back', side: 'both', feeling: 'good_sore' }])).toEqual([])
    expect(find([{ part: 'quads', side: 'both', feeling: 'good_sore' }])).toMatchObject([
      { kind: 'sore_unaimed', helped: null },
    ])
  })

  it('says whether the weight went up when a trained muscle feels unworked', () => {
    const mark: BodyMark = { part: 'chest', side: 'both', feeling: 'unworked' }
    expect(find([mark])).toMatchObject([{ kind: 'unworked_trained', wentUp: false }])
    const heavier = { ...training, sets: sets.map((set) => ({ ...set })) }
    for (const set of heavier.sets) if (set.workoutId === 'a') set.weightKg = 55
    const day = '2026-12-23'
    const work = muscleWork(heavier, day)
    expect(bodyFindings({ ...heavier, marks: [mark], injuries: [], work, day })).toMatchObject([
      { wentUp: true },
    ])
  })
})

describe('injuryTimeline', () => {
  const run: CardioEntry = {
    id: 'run',
    workoutId: 'c',
    activity: 'run',
    durationSeconds: 1500,
    distanceMeters: 5000,
    avgHeartRate: null,
  }
  const all = { ...training, workouts: [...workouts, workout('c', 28)], cardio: [run] }
  const timeline = (injury: Injury) =>
    injuryTimeline({ ...all, injuries: [injury] }, '2026-10-12', '2026-12-30')

  it('marks each workout that loaded the area while it was open, cardio too', () => {
    expect(timeline(ankle)[0]?.loads).toEqual([
      { workoutId: 'b', day: '2026-12-22', names: ['Calf raise'] },
      { workoutId: 'c', day: '2026-12-28', names: ['Run'] },
    ])
    expect(timeline({ ...ankle, healedOn: '2026-12-25' })[0]?.loads).toHaveLength(1)
  })

  it('leaves out an injury that healed before it starts', () => {
    expect(timeline({ ...ankle, startedOn: '2026-08-01', healedOn: '2026-09-01' })).toEqual([])
  })
})
