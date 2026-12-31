export type Point = readonly [x: number, y: number]

const round = (value: number) => Math.round(value * 10) / 10

/** A smooth line through points, flat at each one, so it never dips past a real value. */
export const curveThrough = (points: readonly Point[]) =>
  points
    .map(([x, y], index) => {
      const before = points[index - 1]
      if (!before) return `M${round(x)} ${round(y)}`
      const middle = round((before[0] + x) / 2)
      return `C${middle} ${round(before[1])} ${middle} ${round(y)} ${round(x)} ${round(y)}`
    })
    .join('')

/** Straight lines through points. */
export const lineThrough = (points: readonly Point[]) =>
  points.length === 0 ? '' : `M${points.map(([x, y]) => `${round(x)} ${round(y)}`).join('L')}`

/** The ground under a line, down to `bottom`. */
export const groundUnder = (path: string, points: readonly Point[], bottom: number) => {
  const first = points[0]
  const last = points.at(-1)
  return first && last ? `${path}L${round(last[0])} ${bottom}H${round(first[0])}z` : ''
}

/** Moves labels down so none is closer than `gap` to the one above, then all up to end by `limit`. */
export const spreadLabels = <T extends { y: number }>(
  labels: readonly T[],
  gap: number,
  limit: number,
): T[] => {
  const placed: T[] = []
  for (const label of labels.toSorted((a, b) => a.y - b.y)) {
    const above = placed.at(-1)
    placed.push({ ...label, y: above ? Math.max(label.y, above.y + gap) : label.y })
  }
  const over = Math.max(0, (placed.at(-1)?.y ?? 0) - limit)
  return placed.map((label) => ({ ...label, y: label.y - over }))
}
