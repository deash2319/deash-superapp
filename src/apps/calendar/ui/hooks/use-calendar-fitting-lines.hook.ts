import { useEffect, useState } from 'react'

/** Before the grid is measured, and where the browser can't. */
const USUAL_LINES = 4

type Fit = {
  /** How many rows share the height. */
  rows: number
  /** What a row needs besides its lines, in pixels. */
  headPx: number
  linePx: number
  min: number
}

/**
 * How many lines of events fit in each row of the grid, so a tall window shows more names and a
 * short one says "+2 more". Follows the window when it is resized. Give `ref` to the grid.
 */
export const useCalendarFittingLines = ({ rows, headPx, linePx, min }: Fit) => {
  const [grid, ref] = useState<HTMLElement | null>(null)
  const [height, setHeight] = useState(0)

  useEffect(() => {
    if (!grid || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(() => setHeight(grid.clientHeight))
    observer.observe(grid)
    return () => observer.disconnect()
  }, [grid])

  const lines = height ? Math.floor((height / rows - headPx) / linePx) : USUAL_LINES
  return { ref, lines: Math.max(min, lines) }
}
