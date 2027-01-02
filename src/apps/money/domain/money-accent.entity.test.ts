import { describe, expect, it } from 'vitest'
import {
  ACCENTS,
  ACCENT_PARTS,
  ACCENT_SETS,
  accentName,
  accentsFrom,
  changesTo,
  colourOf,
  setShown,
  withAccent,
  withAccents,
} from './money-accent.entity'

describe('accents', () => {
  it('has the twelve of the design, each once', () => {
    expect(ACCENTS).toHaveLength(12)
    expect(new Set(ACCENTS.map(({ key }) => key)).size).toBe(12)
    expect(accentName('rust')).toBe('Rust')
  })

  it('reads what was saved, and leaves out what it does not know', () => {
    expect(accentsFrom({ mine: 'green', record: 'pink', hall: 'sky', cards: 7 })).toEqual({
      mine: 'green',
    })
    expect(accentsFrom(null)).toEqual({})
    expect(accentsFrom(undefined)).toEqual({})
    expect(accentsFrom(['green'])).toEqual({})
  })

  it('starts each part in today’s colour', () => {
    expect(ACCENT_PARTS.map((part) => colourOf({}, part))).toEqual(['teal', 'plum', 'blue', 'teal'])
    expect(colourOf({ record: 'rust' }, 'record')).toBe('rust')
  })

  it('picking a part’s own colour clears the pick, so it looks exactly as it did', () => {
    expect(withAccent({ mine: 'green' }, 'record', 'rust')).toEqual({
      mine: 'green',
      record: 'rust',
    })
    expect(withAccent({ mine: 'green', record: 'rust' }, 'record', 'plum')).toEqual({
      mine: 'green',
    })
  })

  it('changes only the parts it is told to, or all four', () => {
    expect(withAccents({ mine: 'green', cards: 'sky' }, { record: 'rust', cards: 'teal' })).toEqual(
      {
        mine: 'green',
        record: 'rust',
      },
    )
    expect(changesTo({ mine: 'green' })).toEqual({
      mine: 'green',
      record: 'plum',
      scan: 'blue',
      cards: 'teal',
    })
    expect(withAccents({ record: 'rust' }, changesTo({ mine: 'green' }))).toEqual({ mine: 'green' })
  })

  it('has the five sets, and knows which one is on', () => {
    expect(ACCENT_SETS.map(({ name }) => name)).toEqual([
      'As it was',
      'Garden',
      'Sunset',
      'Sea',
      'Quiet',
    ])
    expect(setShown({})).toBe('As it was')
    const sea = ACCENT_SETS.find(({ name }) => name === 'Sea')
    // Blue is what Scan has anyway.
    expect(sea?.accents).toEqual({ mine: 'sky', record: 'teal', cards: 'green' })
    expect(setShown(sea?.accents ?? {})).toBe('Sea')
    expect(setShown({ mine: 'sky' })).toBeNull()
  })
})
