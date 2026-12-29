import { describe, expect, it } from 'vitest'
import { canBendGlass, createLensFilter, lensBand, lensPush } from './glass-lens'

const card = { width: 300, height: 200, radius: 24 }

describe('lensPush', () => {
  it('leaves the middle alone', () => {
    expect(lensPush(card, 150, 100)).toEqual({ x: -0, y: -0 })
  })

  it('pushes inwards at each edge, most at the very rim', () => {
    expect(lensPush(card, 1, 100).x).toBeGreaterThan(0.8)
    expect(lensPush(card, 299, 100).x).toBeLessThan(-0.8)
    expect(lensPush(card, 150, 1).y).toBeGreaterThan(0.8)
    expect(lensPush(card, 10, 100).x).toBeLessThan(lensPush(card, 1, 100).x)
  })

  it('turns with a rounded corner', () => {
    const corner = lensPush(card, 8, 8)
    expect(corner.x).toBeCloseTo(corner.y)
    expect(corner.x).toBeGreaterThan(0)
  })
})

describe('lensBand', () => {
  it('bends a little even on square corners', () => {
    expect(lensBand(0)).toBe(6)
  })
})

describe('where it cannot be drawn', () => {
  it('gives no filter, so the plain blur stays', () => {
    expect(canBendGlass()).toBe(false)
    // jsdom has no canvas to draw the map on, as a browser out of memory would not.
    expect(createLensFilter('glass-lens-1', card)).toBeNull()
  })
})
