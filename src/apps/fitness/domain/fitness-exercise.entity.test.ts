import { describe, expect, it } from 'vitest'
import {
  byMostDone,
  EXERCISE_LIBRARY,
  exerciseDraftSchema,
  exerciseFromLibrary,
  exerciseLabel,
  isLibraryKey,
  isSameExercise,
  LIBRARY_KEYS,
  roundToStep,
  timesDone,
} from './fitness-exercise.entity'

describe('exercise library', () => {
  it('builds a household exercise with its key and step', () => {
    expect(exerciseFromLibrary('squat', 'e1')).toEqual({
      id: 'e1',
      name: 'Back squat',
      category: 'legs',
      muscleGroup: 'legs',
      equipment: 'barbell',
      loadedAreas: ['knee', 'hip', 'lower_back'],
      stepKg: 5,
      libraryKey: 'squat',
    })
  })

  it('defaults the step to 2.5 kg', () => {
    expect(exerciseFromLibrary('bench_press', 'e1').stepKg).toBe(2.5)
  })

  it('knows its own keys only', () => {
    expect(isLibraryKey('deadlift')).toBe(true)
    expect(isLibraryKey('toString')).toBe(false)
    expect(isLibraryKey('made_up_lift')).toBe(false)
  })

  it('names every entry once', () => {
    const names = LIBRARY_KEYS.map((key) => EXERCISE_LIBRARY[key].name)
    expect(new Set(names).size).toBe(names.length)
  })
})

describe('roundToStep', () => {
  it('rounds to the nearest loadable weight', () => {
    expect(roundToStep(61.3, 2.5)).toBe(62.5)
    expect(roundToStep(61.2, 2.5)).toBe(60)
    expect(roundToStep(103, 5)).toBe(105)
    expect(roundToStep(13.3, 1)).toBe(13)
  })
})

describe('exerciseDraftSchema', () => {
  it('accepts a custom lift and trims its name', () => {
    const draft = {
      name: '  Cable fly ',
      muscleGroup: 'chest',
      equipment: 'cable',
      loadedAreas: ['shoulder'],
      stepKg: 2.5,
    }
    expect(exerciseDraftSchema.parse(draft).name).toBe('Cable fly')
  })

  it('refuses an empty name or an unknown area', () => {
    expect(
      exerciseDraftSchema.safeParse({
        name: ' ',
        muscleGroup: 'chest',
        equipment: 'cable',
        loadedAreas: [],
        stepKg: 1,
      }).success,
    ).toBe(false)
    expect(
      exerciseDraftSchema.safeParse({
        name: 'x',
        muscleGroup: 'chest',
        equipment: 'cable',
        loadedAreas: ['toe'],
        stepKg: 1,
      }).success,
    ).toBe(false)
  })
})

describe('exerciseLabel and isSameExercise', () => {
  it('names the muscle group and equipment', () => {
    expect(exerciseLabel(exerciseFromLibrary('bench_press', 'e1'))).toBe('Chest · Barbell')
    expect(exerciseLabel(exerciseFromLibrary('incline_db_press', 'e2'))).toBe('Chest · Dumbbell')
  })

  it('treats the same name with other equipment as another exercise', () => {
    const fly = { name: 'Fly', equipment: 'cable' } as const
    expect(isSameExercise(fly, { name: ' FLY ', equipment: 'cable' })).toBe(true)
    expect(isSameExercise(fly, { name: 'Fly', equipment: 'dumbbell' })).toBe(false)
  })

  it('gives every library lift a muscle group, chest included', () => {
    const groups = new Set(LIBRARY_KEYS.map((key) => exerciseFromLibrary(key, key).muscleGroup))
    expect(groups.has('chest')).toBe(true)
  })
})

describe('exercises done most often first', () => {
  const sets = [
    { exerciseId: 'row', workoutId: 'w1' },
    { exerciseId: 'row', workoutId: 'w1' },
    { exerciseId: 'row', workoutId: 'w1' },
    { exerciseId: 'press', workoutId: 'w1' },
    { exerciseId: 'press', workoutId: 'w2' },
  ]

  it('counts the workouts an exercise was done in, not its sets', () => {
    const counts = timesDone(sets)
    expect(counts.get('row')).toBe(1)
    expect(counts.get('press')).toBe(2)
    expect(counts.get('squat')).toBeUndefined()
  })

  it('sorts by times done, then by name for ties and exercises never done', () => {
    const exercises = [
      { id: 'squat', name: 'Squat' },
      { id: 'row', name: 'Row' },
      { id: 'curl', name: 'Curl' },
      { id: 'press', name: 'Press' },
    ]
    const sorted = [...exercises].sort(byMostDone(timesDone(sets))).map((e) => e.id)
    expect(sorted).toEqual(['press', 'row', 'curl', 'squat'])
  })
})
