import { useEffect, useState, type RefObject } from 'react'

/** Before the grid is measured, and where the browser can't. */
const USUAL_LINES = 4

type Fit = {
  grid: RefObject<HTMLElement | null>
  /** How many rows share the height. */
  rows: number
  /** What a row needs besides its lines, in pixels. */
  headPx: number
  linePx: number
  min: number
}

/**
 * How many lines of events fit in each row of the grid, so a tall window shows more names and a
 * short one says "+2 more". Follows the window when it is resized.
 */
export const useCalendarFittingLines = ({ grid, rows, headPx, linePx, min }: Fit) => {
  const [height, setHeight] = useState(0)

  useEffect(() => {
    const { current } = grid
    if (!current || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(() => setHeight(current.clientHeight))
    observer.observe(current)
    return () => observer.disconnect()
  }, [grid])

  const lines = height ? Math.floor((height / rows - headPx) / linePx) : USUAL_LINES
  return Math.max(min, lines)
}
