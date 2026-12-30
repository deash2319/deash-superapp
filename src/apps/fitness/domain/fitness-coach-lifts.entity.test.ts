import { describe, expect, it } from 'vitest'
import { coachLifts } from './fitness-coach-lifts.entity'
import { exerciseFromLibrary, LIBRARY_KEYS } from './fitness-exercise.entity'
import type { Injury } from './fitness-injury.entity'

let n = 0
const newId = () => `new${(n += 1)}`
const own = (id: string, name: string, loadedAreas: ('knee' | 'hip')[]) => ({
  ...exerciseFromLibrary('leg_press', id),
  libraryKey: null,
  name,
  loadedAreas,
})
const injury: Injury = {
  id: 'i1',
  personId: 'p1',
  area: 'knee',
  side: 'left',
  level: 'careful',
  note: '',
  startedOn: '2026-12-01',
  healedOn: null,
}

describe('coachLifts', () => {
  it('offers the household’s lifts, its own ones included, and the rest of the library', () => {
    const squat = exerciseFromLibrary('squat', 'squat')
    const { lifts, unchecked } = coachLifts([squat, own('o1', 'Sled', ['knee'])], [], newId)
    expect(lifts.slice(0, 2)).toMatchObject([
      { id: 'squat', libraryKey: 'squat' },
      { id: 'o1', name: 'Sled', libraryKey: 'own_1' },
    ])
    expect(lifts).toHaveLength(LIBRARY_KEYS.length + 1)
    expect(new Set(lifts.map((lift) => lift.id)).size).toBe(lifts.length)
    expect(unchecked).toEqual([])
  })

  it('does not offer a library lift the household already made itself', () => {
    const { lifts } = coachLifts([own('o1', 'leg press', ['knee'])], [], newId)
    expect(lifts.filter((lift) => lift.name.toLowerCase() === 'leg press')).toHaveLength(1)
  })

  it('leaves out lifts that cannot be checked against an injury', () => {
    const bare = own('o1', 'Mystery machine', [])
    expect(coachLifts([bare], [injury], newId)).toMatchObject({ unchecked: [bare] })
    expect(coachLifts([bare], [injury], newId).lifts.some((lift) => lift.id === 'o1')).toBe(false)
    expect(coachLifts([bare], [{ ...injury, healedOn: '2026-12-10' }], newId).unchecked).toEqual([])
  })
})
