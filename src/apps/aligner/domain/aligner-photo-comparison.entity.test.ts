import { describe, expect, it } from 'vitest'
import type { PhotoCheckin } from './aligner-photo-checkin.entity'
import {
  comparisonReadingSchema,
  orderCheckins,
  sharedAngles,
  tidyReading,
  type ComparisonReading,
} from './aligner-photo-comparison.entity'

const checkin = (
  id: string,
  takenOn: string,
  photos: Partial<PhotoCheckin['photos']> = {},
): PhotoCheckin => ({
  id,
  treatmentId: 't1',
  takenOn,
  note: null,
  photos: { left: `${id}/l.jpg`, front: `${id}/f.jpg`, right: `${id}/r.jpg`, ...photos },
})

const reading: ComparisonReading = {
  summary: 'The front teeth look straighter.',
  overall: 'more-aligned',
  alignment: [],
  angles: [{ angle: 'left', clarity: 'clear', changes: ['Canine moved in'] }],
  photoNotes: [],
}

describe('orderCheckins', () => {
  it('puts the earlier day first whichever way round it is given', () => {
    const early = checkin('a', '2026-12-08')
    const late = checkin('b', '2026-12-14')
    expect(orderCheckins(late, early)).toEqual({ earlier: early, later: late })
    expect(orderCheckins(early, late)).toEqual({ earlier: early, later: late })
  })
})

describe('sharedAngles', () => {
  it('keeps only the angles photographed in both weeks', () => {
    const early = checkin('a', '2026-12-08', { left: null })
    const late = checkin('b', '2026-12-14', { right: null })
    expect(sharedAngles(early, late)).toEqual(['front'])
  })
})

describe('tidyReading', () => {
  it('orders the angles left to right and keeps only the compared ones', () => {
    const tidy = tidyReading(
      {
        ...reading,
        angles: [
          { angle: 'right', clarity: 'slight', changes: ['Gap closed'] },
          { angle: 'front', clarity: 'clear', changes: ['Straighter'] },
          { angle: 'left', clarity: 'clear', changes: ['Moved in'] },
        ],
      },
      ['left', 'right'],
    )
    expect(tidy?.angles.map((entry) => entry.angle)).toEqual(['left', 'right'])
  })

  it('cuts long text, drops empty notes and keeps three at most', () => {
    const tidy = tidyReading(
      {
        ...reading,
        summary: `  ${'a'.repeat(900)}  `,
        angles: [
          { angle: 'left', clarity: 'clear', changes: [' ', 'one', 'two', 'three', 'four'] },
        ],
        photoNotes: ['x'.repeat(400)],
      },
      ['left'],
    )
    expect(tidy?.summary).toHaveLength(800)
    expect(tidy?.angles[0]?.changes).toEqual(['one', 'two', 'three'])
    expect(tidy?.photoNotes[0]).toHaveLength(300)
    expect(comparisonReadingSchema.safeParse(tidy).success).toBe(true)
  })

  it('drops an angle with nothing to say', () => {
    const tidy = tidyReading(
      { ...reading, angles: [{ angle: 'left', clarity: 'clear', changes: [' '] }] },
      ['left'],
    )
    expect(tidy?.angles).toEqual([])
  })

  it('keeps up to five alignment points, without empty ones', () => {
    const tidy = tidyReading({ ...reading, alignment: [' ', 'a', 'b', 'c', 'd', 'e', 'f'] }, [
      'left',
    ])
    expect(tidy?.alignment).toEqual(['a', 'b', 'c', 'd', 'e'])
  })

  it('gives null when there is no summary', () => {
    expect(tidyReading({ ...reading, summary: '   ' }, ['left'])).toBeNull()
  })
})

describe('comparisonReadingSchema', () => {
  it('accepts a saved reading', () => {
    expect(comparisonReadingSchema.parse(reading)).toEqual(reading)
  })

  it('refuses an unknown overall read', () => {
    expect(comparisonReadingSchema.safeParse({ ...reading, overall: 'perfect' }).success).toBe(
      false,
    )
  })
})
