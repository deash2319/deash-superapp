export type Bubble = { x: number; y: number; radius: number }

/** The biggest and smallest a bubble gets; the smallest still has room for its icon. */
const MAX_RADIUS = 58
const MIN_RADIUS = 18
/** How much of a phone's width by this height the bubbles fill, so a busy month stays short. */
const TARGET_HEIGHT = 200
const TARGET_FILL = 0.55
/** Kept between two bubbles. */
const GAP = 4

/** Where a circle touches two others: its centre is at these distances from theirs. */
const meetingPoints = (one: Bubble, other: Bubble, toOne: number, toOther: number) => {
  const [dx, dy] = [other.x - one.x, other.y - one.y]
  const apart = Math.hypot(dx, dy)
  if (apart === 0 || apart > toOne + toOther) return []
  const along = (toOne ** 2 - toOther ** 2 + apart ** 2) / (2 * apart)
  const aside = Math.sqrt(Math.max(0, toOne ** 2 - along ** 2))
  const [midX, midY] = [one.x + (along * dx) / apart, one.y + (along * dy) / apart]
  return [1, -1].map((side) => ({
    x: midX + (side * aside * dy) / apart,
    y: midY - (side * aside * dx) / apart,
  }))
}

/** Where a circle touches one other and a wall, or the top. */
const edgePoints = (placed: Bubble, apart: number, radius: number, width: number) => {
  const beside = (x: number) => {
    const down = apart ** 2 - (x - placed.x) ** 2
    return down < 0 ? [] : [{ x, y: placed.y + Math.sqrt(down) }]
  }
  const across = apart ** 2 - (radius - placed.y) ** 2
  const top =
    across < 0 ? [] : [1, -1].map((side) => ({ x: placed.x + side * Math.sqrt(across), y: radius }))
  return [...beside(radius), ...beside(width - radius), ...top]
}

/** The highest place that is free, and the nearest to the middle of two as high. */
const placeFor = (radius: number, placed: readonly Bubble[], width: number) => {
  const reach = (other: Bubble) => other.radius + radius + GAP
  const options = [
    { x: radius, y: radius },
    { x: width - radius, y: radius },
    ...placed.flatMap((other) => edgePoints(other, reach(other), radius, width)),
    ...placed.flatMap((one, index) =>
      placed
        .slice(index + 1)
        .flatMap((other) => meetingPoints(one, other, reach(one), reach(other))),
    ),
  ]
  const TOLERANCE = 0.001
  const free = options.filter(
    ({ x, y }) =>
      x >= radius - TOLERANCE &&
      x <= width - radius + TOLERANCE &&
      y >= radius - TOLERANCE &&
      placed.every((other) => Math.hypot(x - other.x, y - other.y) >= reach(other) - TOLERANCE),
  )
  const middle = width / 2
  const [best] = free.sort(
    (a, b) => Math.round(a.y) - Math.round(b.y) || Math.abs(a.x - middle) - Math.abs(b.x - middle),
  )
  const lowest = Math.max(0, ...placed.map((other) => other.y + other.radius + GAP))
  return best ?? { x: middle, y: lowest + radius }
}

/**
 * A bubble for each amount, sized by area and packed from the top without touching. Give the
 * amounts biggest first; the bubbles come back in the same order.
 */
export const packBubbles = (amounts: readonly number[], width: number) => {
  const shares = amounts.map((amount) => Math.max(0, amount) / Math.max(1, ...amounts))
  const area = shares.reduce((total, share) => total + share, 0)
  const fitting = Math.sqrt((width * TARGET_HEIGHT * TARGET_FILL) / (Math.PI * Math.max(area, 1)))
  const largest = Math.min(MAX_RADIUS, fitting)
  const placed: Bubble[] = []
  for (const share of shares) {
    const radius = Math.max(MIN_RADIUS, largest * Math.sqrt(share))
    placed.push({ ...placeFor(radius, placed, width), radius })
  }
  if (placed.length === 0) return { bubbles: placed, height: 0 }
  // In the middle, also when they don't fill the width.
  const left = Math.min(...placed.map(({ x, radius }) => x - radius))
  const right = Math.max(...placed.map(({ x, radius }) => x + radius))
  const shift = (width - right - left) / 2
  return {
    bubbles: placed.map((bubble) => ({ ...bubble, x: bubble.x + shift })),
    height: Math.max(...placed.map(({ y, radius }) => y + radius)),
  }
}
