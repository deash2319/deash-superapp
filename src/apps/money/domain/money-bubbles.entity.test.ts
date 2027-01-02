import { describe, expect, it } from 'vitest'
import { packBubbles } from './money-bubbles.entity'

const WIDTH = 320
const month = [12_000, 4_200, 4_000, 3_100, 1_840, 1_160, 900, 600, 250, 100]

describe('packBubbles', () => {
  it('gives the most spent the biggest bubble, by area', () => {
    const { bubbles } = packBubbles([10_000, 2_500], WIDTH)
    expect(bubbles[0]!.radius / bubbles[1]!.radius).toBeCloseTo(2, 1)
  })

  it.each([
    ['one', [500]],
    ['two', [500, 500]],
    ['a month', month],
    ['all the same', Array.from({ length: 24 }, () => 700)],
    ['one that dwarfs the rest', [9_999_999, ...Array.from({ length: 23 }, () => 1)]],
  ])('keeps %s inside the width, and no two on each other', (_, amounts) => {
    const { bubbles, height } = packBubbles(amounts, WIDTH)
    expect(bubbles).toHaveLength(amounts.length)
    for (const [index, { x, y, radius }] of bubbles.entries()) {
      // Big enough for its icon.
      expect(radius).toBeGreaterThanOrEqual(18)
      expect(x - radius).toBeGreaterThanOrEqual(-0.01)
      expect(x + radius).toBeLessThanOrEqual(WIDTH + 0.01)
      expect(y - radius).toBeGreaterThanOrEqual(-0.01)
      expect(y + radius).toBeLessThanOrEqual(height + 0.01)
      for (const other of bubbles.slice(index + 1)) {
        const apart = Math.hypot(x - other.x, y - other.y)
        expect(apart).toBeGreaterThanOrEqual(radius + other.radius)
      }
    }
  })

  it('has nothing to draw when nothing was spent', () => {
    expect(packBubbles([], WIDTH)).toEqual({ bubbles: [], height: 0 })
  })
})
