import { describe, expect, it, vi } from 'vitest'
import { bitCount, createBits, drawFrame, withAlpha, wrapBit } from './glass-falling'

const pen = () => {
  const gradient = { addColorStop: vi.fn() }
  const calls = [
    'clearRect', 'beginPath', 'arc', 'fill', 'moveTo', 'lineTo', 'stroke', 'save', 'restore',
    'translate', 'rotate', 'scale', 'quadraticCurveTo', 'fillRect',
  ] // prettier-ignore
  return {
    ...Object.fromEntries(calls.map((name) => [name, vi.fn()])),
    createRadialGradient: () => gradient,
  } as unknown as CanvasRenderingContext2D
}

describe('bitCount', () => {
  it('draws fewer on a phone and none for nothing', () => {
    expect(bitCount('snow', 390)).toBeLessThan(bitCount('snow', 1440))
    expect(bitCount('none', 1440)).toBe(0)
  })
})

describe('withAlpha', () => {
  it('sets the strength of a computed colour', () => {
    expect(withAlpha('rgb(1, 2, 3)', 0.5)).toBe('rgba(1, 2, 3, 0.5)')
    expect(withAlpha('rgba(1, 2, 3, 0.9)', 0)).toBe('rgba(1, 2, 3, 0)')
    expect(withAlpha('red', 0.5)).toBe('red')
  })
})

describe('wrapBit', () => {
  it('brings back what fell off the bottom or drifted out of a side', () => {
    const [bit] = createBits(1, () => 0.5)
    if (!bit) throw new Error('no bit')
    bit.y = 1.1
    wrapBit(bit, () => 0.25)
    expect(bit).toMatchObject({ x: 0.25, y: -0.04 })
    bit.x = 1.1
    wrapBit(bit)
    expect(bit.x).toBe(-0.02)
    bit.x = -0.1
    wrapBit(bit)
    expect(bit.x).toBe(1.02)
  })
})

describe('drawFrame', () => {
  it('moves and draws every kind', () => {
    for (const effect of ['snow', 'rain', 'petals', 'fireflies'] as const) {
      const bits = createBits(3, () => 0.5)
      const before = structuredClone(bits)
      const ink = { fill: 'rgb(255, 255, 255)', edge: 'rgb(0, 0, 0)' }
      drawFrame(effect, bits, { pen: pen(), width: 100, height: 100, time: 900, passed: 30, ink })
      expect(bits).not.toEqual(before)
    }
  })
})
