import { describe, expect, it } from 'vitest'
import { BODY_PARTS, INJURY_AREAS, INJURY_AREA_LABELS } from './fitness.constants'
import { exerciseFromLibrary, LIBRARY_KEYS } from './fitness-exercise.entity'
import { areasLoadedBy, bodyPartOf, injuryAreaOf, musclesOf } from './fitness-muscle.entity'

describe('musclesOf', () => {
  it('gives every library lift at least one main muscle, never also as a helper', () => {
    for (const key of LIBRARY_KEYS) {
      const { main, helps } = musclesOf(exerciseFromLibrary(key, key))
      expect(main.length, key).toBeGreaterThan(0)
      expect(
        main.filter((muscle) => helps.includes(muscle)),
        key,
      ).toEqual([])
    }
  })

  it('tells squats from Romanian deadlifts, and guesses a lift of your own by its group', () => {
    expect(musclesOf(exerciseFromLibrary('squat', 'x')).main).toEqual(['quads'])
    expect(musclesOf(exerciseFromLibrary('romanian_deadlift', 'x')).main).toEqual(['hamstrings'])
    expect(musclesOf({ libraryKey: null, muscleGroup: 'back' }).main).toEqual(['upper_back'])
  })
})

it('matches every body part to an injury area and back', () => {
  for (const part of BODY_PARTS) expect(bodyPartOf(injuryAreaOf(part))).toBe(part)
  for (const area of INJURY_AREAS) expect(INJURY_AREA_LABELS[area]).toBeTruthy()
})

it('counts the muscles a lift works as loaded, besides its joints', () => {
  const areas = areasLoadedBy(exerciseFromLibrary('romanian_deadlift', 'x'))
  expect(areas).toEqual(expect.arrayContaining(['lower_back', 'hip', 'hamstrings', 'glutes']))
  // Its joints and back stay as they were set: a pushdown works the arms but spares the shoulder.
  expect(areasLoadedBy(exerciseFromLibrary('straight_arm_pulldown', 'x'))).not.toContain(
    'upper_back',
  )
})
