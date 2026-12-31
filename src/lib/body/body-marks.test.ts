import { describe, expect, it } from 'vitest'
import {
  BODY_JOINTS,
  BODY_MUSCLES,
  BODY_PART_LABELS,
  feelingOf,
  isJoint,
  partName,
  sameMarks,
  withMark,
  type BodyMark,
} from './body-marks'

const quads: BodyMark = { part: 'quads', side: 'both', feeling: 'good_sore' }

it('names every part once', () => {
  const parts = [...BODY_JOINTS, ...BODY_MUSCLES]
  expect(new Set(parts).size).toBe(Object.keys(BODY_PART_LABELS).length)
  expect(partName('quads', 'both')).toBe('Quads')
  expect(partName('knee', 'left')).toBe('Left knee')
  expect(isJoint('knee')).toBe(true)
  expect(isJoint('quads')).toBe(false)
})

describe('withMark', () => {
  it('marks both sides at once, and clears them', () => {
    expect(withMark([], 'quads', 'both', 'good_sore')).toEqual([quads])
    expect(withMark([quads], 'quads', 'both', null)).toEqual([])
  })

  it('keeps the other side when one side of a pair changes', () => {
    const marks = withMark([quads], 'quads', 'left', 'hurts')
    expect(marks).toEqual([
      { part: 'quads', side: 'left', feeling: 'hurts' },
      { part: 'quads', side: 'right', feeling: 'good_sore' },
    ])
    expect(feelingOf(marks, 'quads', 'left')).toBe('hurts')
    expect(feelingOf(marks, 'quads', 'right')).toBe('good_sore')
    expect(withMark([quads], 'quads', 'right', null)).toEqual([
      { part: 'quads', side: 'left', feeling: 'good_sore' },
    ])
  })

  it('joins two sides that feel the same, and leaves other parts alone', () => {
    const knee: BodyMark = { part: 'knee', side: 'left', feeling: 'hurts' }
    const one = withMark([knee], 'quads', 'left', 'good_sore')
    expect(withMark(one, 'quads', 'right', 'good_sore')).toEqual([knee, quads])
  })
})

it('compares marks in any order', () => {
  const knee: BodyMark = { part: 'knee', side: 'left', feeling: 'hurts' }
  expect(sameMarks([quads, knee], [knee, quads])).toBe(true)
  expect(sameMarks([quads], [{ ...quads, feeling: 'too_sore' }])).toBe(false)
  expect(sameMarks([], [quads])).toBe(false)
})
