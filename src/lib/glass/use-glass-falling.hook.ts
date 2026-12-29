'use client'

import { useEffect, useSyncExternalStore, type RefObject } from 'react'
import type { FallingEffect } from '@/lib/hub-prefs/hub-prefs.entity'
import { bitCount, createBits, drawFrame, type FallingInk } from './glass-falling'

const REDUCED = '(prefers-reduced-motion: reduce)'
/** About 30 frames a second: smooth enough for this, and half the work. */
const FRAME_MS = 30
/** A tab that slept would otherwise move everything at once. */
const LONGEST_STEP_MS = 60
/** How often the colours are read again, in case light and dark was switched. */
const INK_MS = 1000

const media = () =>
  typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia(REDUCED)
    : undefined

/** Whether this person's device asks for less motion. */
export const useReducedMotion = () =>
  useSyncExternalStore(
    (listener) => {
      const list = media()
      list?.addEventListener('change', listener)
      return () => list?.removeEventListener('change', listener)
    },
    () => media()?.matches ?? false,
    () => true,
  )

const inkOf = (canvas: HTMLCanvasElement): FallingInk => {
  const style = getComputedStyle(canvas)
  return { fill: style.color, edge: style.outlineColor }
}

/**
 * Draws what falls on a canvas the size of the window. It stops while the page is hidden, and
 * never starts for someone whose device asks for less motion.
 */
export const useGlassFalling = (
  canvasRef: RefObject<HTMLCanvasElement | null>,
  effect: FallingEffect,
) => {
  const isReduced = useReducedMotion()

  useEffect(() => {
    const canvas = canvasRef.current
    const pen = canvas?.getContext('2d')
    if (!canvas || !pen || effect === 'none' || isReduced) return
    let handle = 0
    let last = 0
    let inkAt = 0
    let ink = inkOf(canvas)
    let bits = createBits(0)

    const tick = (time: number) => {
      handle = requestAnimationFrame(tick)
      if (time - last < FRAME_MS) return
      if (time - inkAt > INK_MS) {
        ink = inkOf(canvas)
        inkAt = time
      }
      const passed = Math.min(LONGEST_STEP_MS, time - last)
      last = time
      const { width, height } = canvas
      drawFrame(effect, bits, { pen, width, height, time, passed, ink })
    }
    const start = () => {
      cancelAnimationFrame(handle)
      canvas.width = window.innerWidth
      canvas.height = window.innerHeight
      if (document.hidden) return
      bits = createBits(bitCount(effect, canvas.width))
      last = performance.now()
      handle = requestAnimationFrame(tick)
    }

    start()
    window.addEventListener('resize', start)
    document.addEventListener('visibilitychange', start)
    return () => {
      cancelAnimationFrame(handle)
      window.removeEventListener('resize', start)
      document.removeEventListener('visibilitychange', start)
      pen.clearRect(0, 0, canvas.width, canvas.height)
    }
  }, [canvasRef, effect, isReduced])
}
