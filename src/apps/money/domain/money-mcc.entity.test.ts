import { describe, expect, it } from 'vitest'
import {
  coversMcc,
  formatMcc,
  formatMccRange,
  isMccRange,
  mccName,
  mccVerdict,
  parseMcc,
  parseMccRanges,
  sortMccRules,
  type MccRule,
} from './money-mcc.entity'

const rule = (id: string, list: MccRule['list'], from: number, to = from): MccRule => ({
  id,
  cardId: 'card',
  list,
  from,
  to,
  note: null,
  createdAt: new Date(2026, 0, 1),
})

describe('MCCs', () => {
  it('always shows four digits', () => {
    expect(formatMcc(742)).toBe('0742')
    expect(formatMcc(5812)).toBe('5812')
    expect(formatMccRange({ from: 5812, to: 5812 })).toBe('5812')
    expect(formatMccRange({ from: 5811, to: 5814 })).toBe('5811–5814')
  })

  it('reads one code only when it has four digits', () => {
    expect(parseMcc(' 5812 ')).toBe(5812)
    expect(parseMcc('0742')).toBe(742)
    expect(parseMcc('742')).toBeNull()
    expect(parseMcc('58123')).toBeNull()
    expect(parseMcc('58a2')).toBeNull()
  })

  it('reads a list the way banks write it', () => {
    expect(parseMccRanges('5811-5814, 5499 5812;0742\n4111 – 4112')).toEqual([
      { from: 5811, to: 5814 },
      { from: 5499, to: 5499 },
      { from: 5812, to: 5812 },
      { from: 742, to: 742 },
      { from: 4111, to: 4112 },
    ])
  })

  it('drops a code typed twice', () => {
    expect(parseMccRanges('5812, 5812, 5811-5814, 5811 - 5814')).toEqual([
      { from: 5812, to: 5812 },
      { from: 5811, to: 5814 },
    ])
  })

  it('saves nothing from a list with a mistake in it', () => {
    expect(parseMccRanges('')).toBeNull()
    expect(parseMccRanges('5812, 581')).toBeNull()
    expect(parseMccRanges('5814-5811')).toBeNull()
    expect(parseMccRanges('5812-')).toBeNull()
    expect(parseMccRanges('dining')).toBeNull()
    const tooMany = Array.from({ length: 101 }, (_, index) => String(1000 + index)).join(',')
    expect(parseMccRanges(tooMany)).toBeNull()
  })

  it('checks a range is whole codes in order', () => {
    expect(isMccRange({ from: 0, to: 9999 })).toBe(true)
    expect(isMccRange({ from: 5814, to: 5811 })).toBe(false)
    expect(isMccRange({ from: -1, to: 5 })).toBe(false)
    expect(isMccRange({ from: 5, to: 10000 })).toBe(false)
    expect(isMccRange({ from: 1.5, to: 2 })).toBe(false)
    expect(coversMcc({ from: 5811, to: 5814 }, 5811)).toBe(true)
    expect(coversMcc({ from: 5811, to: 5814 }, 5814)).toBe(true)
    expect(coversMcc({ from: 5811, to: 5814 }, 5815)).toBe(false)
  })

  it('says whether a card earns on a code, a blacklist entry winning', () => {
    const rules = [
      rule('a', 'earns', 5811, 5814),
      rule('b', 'excluded', 5813),
      rule('c', 'earns', 5411),
    ]
    expect(mccVerdict(rules, 5812)).toMatchObject({ verdict: 'earns', isOnBoth: false })
    expect(mccVerdict(rules, 5813)).toMatchObject({ verdict: 'excluded', isOnBoth: true })
    expect(mccVerdict(rules, 5813).matches.map(({ id }) => id)).toEqual(['a', 'b'])
    expect(mccVerdict(rules, 9399)).toEqual({ verdict: 'not-listed', matches: [], isOnBoth: false })
    expect(mccVerdict([], 5812).verdict).toBe('not-listed')
  })

  it('sorts entries by code', () => {
    const sorted = sortMccRules([
      rule('x', 'earns', 5812),
      rule('y', 'earns', 4111, 4112),
      rule('z', 'excluded', 4111),
    ])
    expect(sorted.map(({ id }) => id)).toEqual(['z', 'y', 'x'])
  })

  it('names common codes and nothing else', () => {
    expect(mccName(5812)).toBe('Restaurants')
    expect(mccName(5411)).toBe('Supermarkets and grocery stores')
    expect(mccName(1234)).toBeNull()
  })
})
