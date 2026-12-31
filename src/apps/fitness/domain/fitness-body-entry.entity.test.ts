import { describe, expect, it } from 'vitest'
import {
  bodyCheckSchema,
  tooSoreMuscles,
  usableFeelings,
  type BodyEntry,
} from './fitness-body-entry.entity'

const entry = (feltOn: string, marks: BodyEntry['marks'] = []): BodyEntry => ({
  id: feltOn,
  personId: 'p1',
  feltOn,
  marks,
})

describe('bodyCheckSchema', () => {
  const check = (marks: unknown[]) =>
    bodyCheckSchema.safeParse({ feltOn: '2026-12-30', marks, injuries: [] }).success

  it('takes each side of a part, but not a side besides both', () => {
    const quads = { part: 'quads', feeling: 'good_sore' }
    expect(
      check([
        { ...quads, side: 'left' },
        { ...quads, side: 'right' },
      ]),
    ).toBe(true)
    expect(
      check([
        { ...quads, side: 'both' },
        { ...quads, side: 'right' },
      ]),
    ).toBe(false)
    expect(
      check([
        { ...quads, side: 'left' },
        { ...quads, side: 'left' },
      ]),
    ).toBe(false)
  })

  it('lets a joint only hurt', () => {
    expect(check([{ part: 'knee', side: 'left', feeling: 'hurts' }])).toBe(true)
    expect(check([{ part: 'knee', side: 'left', feeling: 'unworked' }])).toBe(false)
  })
})

describe('usableFeelings', () => {
  it('takes the latest entry up to three days old', () => {
    const entries = [entry('2026-12-20'), entry('2026-12-28')]
    expect(usableFeelings(entries, '2026-12-31')).toEqual({ entry: entries[1], daysAgo: 3 })
    expect(usableFeelings(entries, '2027-01-01')).toBeNull()
    expect(usableFeelings([], '2026-12-31')).toBeNull()
  })

  it("counts this morning's entry when the server is still on yesterday", () => {
    expect(usableFeelings([entry('2026-12-31')], '2026-12-30')?.daysAgo).toBe(0)
  })
})

it('names only muscles that are too sore', () => {
  const entries = [
    entry('2026-12-30', [
      { part: 'chest', side: 'left', feeling: 'too_sore' },
      { part: 'quads', side: 'both', feeling: 'good_sore' },
      { part: 'knee', side: 'left', feeling: 'hurts' },
    ]),
  ]
  expect([...tooSoreMuscles(entries, '2026-12-30')]).toEqual(['chest'])
})
