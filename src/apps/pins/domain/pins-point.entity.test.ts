import { expect, it } from 'vitest'
import { distanceLabel, metresBetween, pointOf } from './pins-point.entity'

it('measures the ground between two points', () => {
  const a = { latitude: 1.3, longitude: 103.8 }
  expect(metresBetween(a, a)).toBe(0)
  expect(metresBetween(a, { latitude: 1.31, longitude: 103.8 })).toBeCloseTo(1112, 0)
})

it('has a point only when both halves are known', () => {
  expect(pointOf({ latitude: 1, longitude: 2 })).toEqual({ latitude: 1, longitude: 2 })
  expect(pointOf({ latitude: 0, longitude: 0 })).toEqual({ latitude: 0, longitude: 0 })
  expect(pointOf({ latitude: null, longitude: null })).toBeNull()
})

it('says a distance as exactly as is useful', () => {
  expect(distanceLabel(3)).toBe('10 m')
  expect(distanceLabel(354)).toBe('350 m')
  expect(distanceLabel(997)).toBe('1.0 km')
  expect(distanceLabel(2440)).toBe('2.4 km')
  expect(distanceLabel(9970)).toBe('10 km')
  expect(distanceLabel(38_400)).toBe('38 km')
})
