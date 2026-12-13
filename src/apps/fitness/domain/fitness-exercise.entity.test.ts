import { describe, expect, it } from 'vitest'
import {
  EXERCISE_LIBRARY,
  exerciseDraftSchema,
  exerciseFromLibrary,
  isLibraryKey,
  LIBRARY_KEYS,
  roundToStep,
} from './fitness-exercise.entity'

describe('exercise library', () => {
  it('builds a household exercise with its key and step', () => {
    expect(exerciseFromLibrary('squat', 'e1')).toEqual({
      id: 'e1',
      name: 'Back squat',
      category: 'legs',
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
    const draft = { name: '  Cable fly ', category: 'push', loadedAreas: ['shoulder'], stepKg: 2.5 }
    expect(exerciseDraftSchema.parse(draft).name).toBe('Cable fly')
  })

  it('refuses an empty name or an unknown area', () => {
    expect(
      exerciseDraftSchema.safeParse({ name: ' ', category: 'push', loadedAreas: [], stepKg: 1 })
        .success,
    ).toBe(false)
    expect(
      exerciseDraftSchema.safeParse({
        name: 'x',
        category: 'push',
        loadedAreas: ['toe'],
        stepKg: 1,
      }).success,
    ).toBe(false)
  })
})
