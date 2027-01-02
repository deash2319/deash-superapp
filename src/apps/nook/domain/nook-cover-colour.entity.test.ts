import { describe, expect, it } from 'vitest'
import {
  bookLook,
  contrast,
  fromHex,
  PLAIN_COVER,
  READABLE,
  readCoverColours,
  toHex,
  type Rgb,
} from './nook-cover-colour.entity'

/** Pixels of these colours, each as many times as it says. */
const pixels = (...parts: [Rgb, number][]) =>
  parts.flatMap(([rgb, times]) => Array.from({ length: times }, () => [...rgb, 255]).flat())

const TEAL: Rgb = [15, 90, 94]
const CREAM: Rgb = [240, 225, 190]
const WHITE: Rgb = [255, 255, 255]

describe('readCoverColours', () => {
  it('takes the main colour and another of the cover’s own that reads on it', () => {
    expect(readCoverColours(pixels([TEAL, 70], [CREAM, 20], [[20, 80, 90], 10]))).toEqual({
      colour: '#0f5a5e',
      ink: toHex(CREAM),
    })
  })

  it('prefers a real colour to a little more white', () => {
    expect(readCoverColours(pixels([WHITE, 55], [TEAL, 45]))?.colour).toBe('#0f5a5e')
  })

  it('falls back to cream or ink when the cover is one colour', () => {
    expect(readCoverColours(pixels([TEAL, 9]))?.ink).toBe('#fbf4e4')
    expect(readCoverColours(pixels([[250, 220, 60], 9]))?.ink).toBe('#16181d')
  })

  it('has nothing to say about an empty or see-through picture', () => {
    expect(readCoverColours([])).toBeNull()
    expect(readCoverColours([1, 2, 3, 0])).toBeNull()
  })
})

describe('bookLook', () => {
  // Every kind of cover: pale, mid, strong, black and white, each with an ink that does not work.
  const covers = [
    '#f5b8c4',
    '#ffffff',
    '#000000',
    '#808080',
    '#f4c531',
    '#0f5a5e',
    '#a63f63',
    '#7f8c2a',
  ]
  it.each(covers)('keeps words on %s readable, and its accent on both pages', (colour) => {
    const look = bookLook({ colour, ink: colour })
    const on = (one: string, two: string) => contrast(fromHex(one), fromHex(two))
    expect(look.colour).toBe(colour)
    expect(on(look.ink, look.colour)).toBeGreaterThanOrEqual(READABLE)
    expect(on(look.accentLight, '#ffffff')).toBeGreaterThanOrEqual(READABLE)
    expect(on(look.accentDark, '#22252b')).toBeGreaterThanOrEqual(READABLE)
  })

  it('leaves colours that already work alone', () => {
    expect(bookLook({ colour: '#0f5a5e', ink: '#f7efdb' })).toMatchObject({
      ink: '#f7efdb',
      accentLight: '#0f5a5e',
    })
  })

  it('gives a book without a cover the app’s own colours', () => {
    expect(bookLook({ colour: null, ink: null }).colour).toBe(PLAIN_COVER.colour)
  })
})
