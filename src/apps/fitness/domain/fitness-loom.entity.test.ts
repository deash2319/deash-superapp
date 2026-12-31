import { describe, expect, it } from 'vitest'
import { exerciseFromLibrary, type LibraryKey } from './fitness-exercise.entity'
import type { Injury } from './fitness-injury.entity'
import {
  addIn,
  areaToAskAbout,
  bankFor,
  dayMinutes,
  nextMonday,
  swapIn,
  weeklySets,
  weigh,
  weighAll,
  type LoomContext,
} from './fitness-loom.entity'
import type { Routine, RoutineExercise } from './fitness-routine.entity'
import type { LiftSet, Workout } from './fitness-workout.entity'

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
const done = (workoutId: string, exerciseId: string, weightKg: number, reps: number[]): LiftSet[] =>
  reps.map((count, index) => ({
    id: `${workoutId}-${exerciseId}-${index}`,
    workoutId,
    exerciseId,
    setNo: index + 1,
    reps: count,
    weightKg,
    doneAt: new Date(2026, 11, 1, 18, index),
  }))
const KEYS: LibraryKey[] = [
  'bench_press',
  'overhead_press',
  'pull_up',
  'plank',
  'squat',
  'calf_raise',
  'leg_curl',
]
const injury = (change: Partial<Injury>): Injury => ({
  id: 'i1',
  personId: 'p1',
  area: 'shoulder',
  side: 'left',
  level: 'careful',
  note: '',
  startedOn: '2026-12-01',
  healedOn: null,
  ...change,
})
const planned = (exerciseId: string, change: Partial<RoutineExercise> = {}): RoutineExercise => ({
  id: `slot-${exerciseId}`,
  exerciseId,
  sets: 3,
  repsLow: 6,
  repsHigh: 8,
  targetKg: null,
  restSeconds: 90,
  note: '',
  ...change,
})
const context = (change: Partial<LoomContext> = {}): LoomContext => ({
  exercises: KEYS.map((key) => exerciseFromLibrary(key, key)),
  workouts: [workout('a', 14), workout('b', 21)],
  sets: [
    ...done('a', 'bench_press', 50, [8, 8, 8]),
    ...done('b', 'bench_press', 50, [8, 8, 8]),
    ...done('a', 'overhead_press', 30, [10, 9, 8]),
    ...done('b', 'pull_up', 0, [8, 8, 8]),
    ...done('b', 'plank', 0, [0]).map((set) => ({ ...set, durationSeconds: 45 })),
  ],
  maxes: [],
  injuries: [],
  tooSore: new Set(),
  routine: null,
  goal: 'muscle',
  ...change,
})
const weighed = (id: string, change?: Partial<LoomContext>, plan?: Partial<RoutineExercise>) => {
  const all = context(change)
  const exercise = all.exercises.find((one) => one.id === id)!
  const { planned: result, placement } = weigh(planned(id, plan), exercise, all)
  return { kg: result.targetKg, ...placement }
}

describe('weigh', () => {
  it('goes up a step once every set reached the top, as the phone does', () => {
    expect(weighed('bench_press')).toMatchObject({ kg: 52.5, kind: 'up', change: 2.5 })
  })

  it('stays when a set was short, or when more sets are asked for than were done', () => {
    expect(weighed('bench_press', {}, { repsHigh: 10 })).toMatchObject({ kg: 50, kind: 'same' })
    const more = weighed('bench_press', {}, { sets: 4 })
    expect(more).toMatchObject({ kg: 50, kind: 'same' })
    expect(more.why).toBe('You did 3 sets at this weight last time, so do all 4 first.')
  })

  it('never goes up on a careful area or a muscle that is too sore', () => {
    expect(weighed('bench_press', { injuries: [injury({})] })).toMatchObject({
      kg: 50,
      kind: 'same',
      why: 'Kept the same, to go easy on your shoulder.',
    })
    expect(weighed('bench_press', { tooSore: new Set(['chest'] as const) })).toMatchObject({
      kg: 50,
      kind: 'same',
    })
  })

  it('gives no weight to a lift that loads an avoided area', () => {
    const injuries = [injury({ level: 'avoid' })]
    expect(weighed('bench_press', { injuries })).toMatchObject({ kg: null, kind: 'down' })
    const calf = [injury({ level: 'avoid', area: 'calves' })]
    expect(weighed('calf_raise', { injuries: calf })).toMatchObject({
      kind: 'new',
      why: 'It works your calf, so start light.',
    })
  })

  it('starts a new lift light, or from a max typed in, rounded down', () => {
    expect(weighed('squat')).toMatchObject({ kg: null, kind: 'new', change: null })
    const maxes = [
      {
        id: 'm',
        personId: 'p1',
        exerciseId: 'squat',
        reps: 3,
        weightKg: 100,
        testedOn: '2026-12-01',
      },
    ]
    // About 110 for one rep, so about 87 for eight: down to the 5 kg step.
    expect(weighed('squat', { maxes })).toMatchObject({ kg: 85, kind: 'new' })
    const knee = [injury({ area: 'knee' })]
    expect(weighed('squat', { maxes, injuries: knee }).kg).toBe(75)
  })

  it('adds weight to a bodyweight lift only once its reps are there', () => {
    expect(weighed('pull_up')).toMatchObject({ kg: 2.5, kind: 'up', change: 2.5 })
    expect(weighed('pull_up', {}, { repsHigh: 10 })).toMatchObject({ kg: null, kind: 'same' })
    expect(weighed('plank')).toMatchObject({ kg: null, kind: 'same' })
  })
})

describe('swapIn', () => {
  const place = { id: 'slot', sets: 4, restSeconds: 120 }

  it('keeps the place, sets and rest, and never converts the old weight', () => {
    const press = context().exercises.find((one) => one.id === 'overhead_press')!
    expect(swapIn(place, press, context())).toEqual({
      id: 'slot',
      exerciseId: 'overhead_press',
      sets: 4,
      restSeconds: 120,
      repsLow: 8,
      repsHigh: 10,
      targetKg: 30,
      note: '',
    })
  })

  it('takes the reps from the current routine, or the goal for a new lift', () => {
    const routine = {
      days: [{ exercises: [planned('overhead_press', { repsLow: 5, repsHigh: 7 })] }],
    }
    const press = context().exercises.find((one) => one.id === 'overhead_press')!
    expect(swapIn(place, press, context({ routine: routine as Routine }))).toMatchObject({
      repsLow: 5,
      repsHigh: 7,
    })
    const curl = context().exercises.find((one) => one.id === 'leg_curl')!
    expect(addIn('new', curl, context())).toMatchObject({ sets: 3, repsLow: 8, repsHigh: 12 })
  })

  it('gives the same as weighing the whole week, so dragging away and back changes nothing', () => {
    const day = { id: 'd', name: 'Upper', exercises: [planned('bench_press')] }
    expect(weighAll([day], context())[0]?.exercises[0]?.targetKg).toBe(52.5)
  })
})

it('banks lifts done most often first, new ones of the week apart, and the rest folded', () => {
  const day = { id: 'd', name: 'Lower', exercises: [planned('squat')] }
  const bank = bankFor([day], context({ injuries: [injury({ level: 'avoid', area: 'ankle' })] }))
  expect(bank.groups.map(({ category, lifts }) => [category, lifts.length])).toEqual([
    ['push', 2],
    ['pull', 1],
    ['core', 1],
  ])
  expect(bank.groups[0]?.lifts[0]).toMatchObject({
    exercise: { name: 'Bench press' },
    lastDay: '21 Dec',
    avoid: null,
  })
  expect(bank.groups[0]?.lifts[0]?.threeRepKg).toBeGreaterThan(50)
  expect(bank.fresh.map(({ exercise }) => exercise.name)).toEqual(['Back squat'])
  expect(bank.rest.map(({ exercise, avoid }) => [exercise.name, avoid])).toEqual([
    ['Calf raise', 'loads your ankle'],
    ['Leg curl', null],
  ])
})

it('estimates minutes, weekly sets and the Monday to start on', () => {
  const day = { id: 'd', name: 'Upper', exercises: [planned('bench_press'), planned('squat')] }
  expect(dayMinutes(day)).toBe(18)
  expect(dayMinutes({ exercises: [] })).toBe(0)
  const sets = weeklySets(
    { days: [day, { ...day, id: 'e', exercises: [] }], daysPerWeek: 4 },
    context().exercises,
  )
  expect([...sets]).toEqual([
    ['chest', 6],
    ['legs', 6],
  ])
  expect(nextMonday(new Date(2026, 11, 30, 23))).toBe('2027-01-04')
  expect(nextMonday(new Date(2026, 11, 28, 8))).toBe('2027-01-04')
})

describe('areaToAskAbout', () => {
  it('spots a body area to protect that isn’t recorded', () => {
    expect(areaToAskAbout('help me rehab my back', [])).toBe('lower_back')
    expect(areaToAskAbout('My knee hurts on squats', [])).toBe('knee')
    expect(areaToAskAbout('My knee hurts', [injury({ area: 'knee' })])).toBeNull()
  })

  it('leaves ordinary requests alone', () => {
    expect(areaToAskAbout('more shoulder work, no barbell', [])).toBeNull()
    expect(areaToAskAbout('build my back and quads', [])).toBeNull()
  })
})
