import { expect, it } from 'vitest'
import {
  curveThrough,
  groundUnder,
  lineThrough,
  spreadLabels,
  type Point,
} from './health-chart-paths'

const points: Point[] = [
  [0, 10],
  [20, 30],
]

it('draws lines, and the ground under them', () => {
  expect(curveThrough(points)).toBe('M0 10C10 10 10 30 20 30')
  expect(lineThrough(points)).toBe('M0 10L20 30')
  expect(groundUnder(lineThrough(points), points, 90)).toBe('M0 10L20 30L20 90H0z')
  expect([curveThrough([]), lineThrough([]), groundUnder('', [], 90)]).toEqual(['', '', ''])
})

it('keeps labels apart, and on the chart', () => {
  const spread = spreadLabels([{ y: 100 }, { y: 95 }, { y: 20 }], 30, 110)
  expect(spread.map(({ y }) => y)).toEqual([5, 80, 110])
})
