import { describe, expect, it } from 'vitest'
import {
  applyRoutineDraft,
  formTipsSchema,
  routineDraftSchema,
  type RoutineDraft,
} from './fitness-coach.entity'
import { exerciseFromLibrary } from './fitness-exercise.entity'
import type { Injury } from './fitness-injury.entity'
import { latestMaxes, type RepMax } from './fitness-rep-max.entity'

const exercises = [
  exerciseFromLibrary('bench_press', 'bench'),
  exerciseFromLibrary('squat', 'squat'),
  exerciseFromLibrary('overhead_press', 'ohp'),
  { ...exerciseFromLibrary('dead_bug', 'bug') },
]

const maxes = latestMaxes([
  { id: 'm1', personId: 'p1', exerciseId: 'bench', reps: 3, weightKg: 70, testedOn: '2026-12-01' },
  { id: 'm2', personId: 'p1', exerciseId: 'squat', reps: 3, weightKg: 100, testedOn: '2026-12-01' },
] satisfies RepMax[])

const planned = (exerciseKey: string, percentOfMax: number | null = 75) => ({
  exerciseKey,
  sets: 3,
  repsLow: 6,
  repsHigh: 8,
  percentOfMax,
  restSeconds: 120,
  note: '',
})

const draft: RoutineDraft = {
  name: 'Upper lower',
  summary: 'Two days a week.',
  days: [
    { name: 'Upper', exercises: [planned('bench_press'), planned('overhead_press')] },
    { name: 'Lower', exercises: [planned('squat'), planned('dead_bug', null)] },
  ],
}

const injury = (overrides: Partial<Injury>): Injury => ({
  id: 'i1',
  personId: 'p1',
  area: 'shoulder',
  side: 'right',
  level: 'avoid',
  note: '',
  startedOn: '2026-11-01',
  healedOn: null,
  ...overrides,
})

let n = 0
const newId = () => `id${(n += 1)}`

describe('applyRoutineDraft', () => {
  it('works out starting weights from the maxes, rounded to the step', () => {
    const { days, removed } = applyRoutineDraft(draft, { exercises, maxes, injuries: [], newId })
    expect(removed).toEqual([])
    // Bench 3RM 70 -> e1RM 77 -> 75% = 57.75 -> 57.5. Squat 110 -> 82.5 -> 85 (5 kg steps).
    expect(days[0]?.exercises.map((e) => e.targetKg)).toEqual([57.5, null])
    expect(days[1]?.exercises.map((e) => e.targetKg)).toEqual([85, null])
  })

  it('drops lifts that load an area to avoid and says why', () => {
    const { days, removed } = applyRoutineDraft(draft, {
      exercises,
      maxes,
      injuries: [injury({})],
      newId,
    })
    expect(days.map((day) => day.name)).toEqual(['Lower'])
    expect(removed).toEqual([
      { exerciseKey: 'bench_press', reason: 'loads your shoulder' },
      { exerciseKey: 'overhead_press', reason: 'loads your shoulder' },
    ])
  })

  it('keeps careful lifts lighter, with a note', () => {
    const { days } = applyRoutineDraft(
      { ...draft, days: [{ name: 'Upper', exercises: [planned('bench_press', 90)] }] },
      { exercises, maxes, injuries: [injury({ level: 'careful' })], newId },
    )
    const bench = days[0]?.exercises[0]
    // Capped at 70% of 77 = 53.9, rounded down to 52.5 so it stays under the cap.
    expect(bench?.targetKg).toBe(52.5)
    expect(bench?.note).toBe('Go lighter: your shoulder is marked careful.')
  })

  it('drops exercises the coach made up', () => {
    const { removed } = applyRoutineDraft(
      {
        ...draft,
        days: [{ name: 'Day', exercises: [planned('bench_press'), planned('kettlebell_juggle')] }],
      },
      { exercises, maxes, injuries: [], newId },
    )
    expect(removed).toEqual([
      { exerciseKey: 'kettlebell_juggle', reason: 'not in your exercise list' },
    ])
  })
})

describe('coach schemas', () => {
  it('refuses a rep range upside down', () => {
    const bad = {
      ...draft,
      days: [{ name: 'Day', exercises: [{ ...planned('squat'), repsLow: 10, repsHigh: 5 }] }],
    }
    expect(routineDraftSchema.safeParse(bad).success).toBe(false)
  })

  it('needs at least one cue', () => {
    expect(formTipsSchema.safeParse({ cues: [], mistakes: [], injuryNotes: [] }).success).toBe(
      false,
    )
  })
})
