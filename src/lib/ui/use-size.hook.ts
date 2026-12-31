'use client'

import { useLayoutEffect, useRef, useState } from 'react'

export type Size = { width: number; height: number }

/**
 * The size of an element in pixels, followed as it changes, for a chart drawn to fit. Nothing is
 * known on the first render, so draw nothing while `size` is null. Where a browser can't tell
 * (or a test runner), it stays at `fallback`.
 */
export const useSize = <T extends HTMLElement>(fallback: Size = { width: 960, height: 480 }) => {
  const ref = useRef<T>(null)
  const [size, setSize] = useState<Size | null>(null)
  const { width, height } = fallback
  useLayoutEffect(() => {
    const element = ref.current
    if (!element) return
    const read = () => {
      const box = element.getBoundingClientRect()
      const next = box.width > 0 ? { width: box.width, height: box.height } : { width, height }
      setSize((current) =>
        current && current.width === next.width && current.height === next.height ? current : next,
      )
    }
    read()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(read)
    observer.observe(element)
    return () => observer.disconnect()
  }, [width, height])
  return { ref, size }
}
