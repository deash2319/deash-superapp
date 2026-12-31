import { expect, it } from 'vitest'
import { BODY_JOINTS, BODY_MUSCLES } from './body-marks'
import { BODY_SHAPES, JOINT_DOTS } from './body-shapes'

const startX = (d: string) => Number(/^M([\d.]+)/.exec(d)?.[1])

it('has somewhere to tap for every part, on each side', () => {
  const drawn = new Set(
    [...BODY_SHAPES.front, ...BODY_SHAPES.back, ...JOINT_DOTS].map((s) => `${s.part}/${s.side}`),
  )
  for (const part of [...BODY_JOINTS, ...BODY_MUSCLES]) {
    expect(drawn).toContain(`${part}/left`)
    expect(drawn).toContain(`${part}/right`)
  }
})

it('names sides as the person has them: their right is on the left of a front view', () => {
  const x = (view: 'front' | 'back', side: 'left' | 'right') =>
    startX(BODY_SHAPES[view].find((s) => s.part === 'triceps' && s.side === side)?.d ?? '')
  expect(x('front', 'right')).toBeLessThan(x('front', 'left'))
  expect(x('back', 'left')).toBeLessThan(x('back', 'right'))
})
