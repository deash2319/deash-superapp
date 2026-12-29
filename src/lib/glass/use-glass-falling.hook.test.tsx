import { renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useGlassFalling, useReducedMotion } from './use-glass-falling.hook'

const canvasRef = () => {
  const canvas = document.createElement('canvas')
  canvas.getContext = vi.fn(() => ({ clearRect: vi.fn() })) as never
  return { current: canvas }
}

afterEach(() => vi.restoreAllMocks())

describe('useGlassFalling', () => {
  it('runs while shown and stops when it goes', () => {
    const start = vi.spyOn(window, 'requestAnimationFrame').mockReturnValue(7)
    const stop = vi.spyOn(window, 'cancelAnimationFrame')
    const { unmount } = renderHook(() => useGlassFalling(canvasRef(), 'snow'))
    expect(start).toHaveBeenCalled()
    unmount()
    expect(stop).toHaveBeenCalledWith(7)
  })

  it('never starts with nothing to draw, or when less motion is asked for', () => {
    const start = vi.spyOn(window, 'requestAnimationFrame')
    renderHook(() => useGlassFalling(canvasRef(), 'none'))
    vi.stubGlobal('matchMedia', () => ({
      matches: true,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }))
    expect(renderHook(() => useReducedMotion()).result.current).toBe(true)
    renderHook(() => useGlassFalling(canvasRef(), 'snow'))
    vi.unstubAllGlobals()
    expect(start).not.toHaveBeenCalled()
  })
})
