import { expect, it } from 'vitest'
import { cardioHill, heightOf, liftHill, threadFor } from './fitness-hill-shapes'

const place = { x: 0, ground: 100, width: 60, height: 80 }

it('stands taller nearer the best, and never vanishes', () => {
  expect(heightOf(1, 80)).toBe(80)
  expect(heightOf(0.9, 80)).toBeGreaterThan(heightOf(0.8, 80))
  expect(heightOf(0.1, 80)).toBeCloseTo(6.4)
})

it('draws a peak for each set, topped by the best one', () => {
  const hill = liftHill({ peaks: [0.8, 1, 0.9] }, place)
  expect(hill.top).toBe(20)
  expect(hill.path.match(/L/g)).toHaveLength(12)
  expect(hill.path.startsWith('M1.8 100')).toBe(true)
})

it('draws cardio as one smooth hill, taller for longer', () => {
  expect(cardioHill({ minutes: 45 }, place).top).toBeLessThan(
    cardioHill({ minutes: 10 }, place).top,
  )
})

it('picks a thread by what changed', () => {
  expect([threadFor(2.5), threadFor(0), threadFor(-1)]).toEqual(['up', 'same', 'down'])
})
