/** Red, green and blue, 0 to 255. */
export type Rgb = readonly [number, number, number]

/** A cover's main colour, and one of its own that can be read on it. */
export type CoverColours = { colour: string; ink: string }

/** Small text needs this much contrast (WCAG AA). */
export const READABLE = 4.5

const CREAM: Rgb = [251, 244, 228]
const INK: Rgb = [22, 24, 29]

export const toHex = (rgb: Rgb) =>
  `#${rgb.map((part) => Math.round(part).toString(16).padStart(2, '0')).join('')}`

export const fromHex = (hex: string): Rgb => {
  const part = (at: number) => Number.parseInt(hex.slice(at, at + 2), 16)
  return [part(1), part(3), part(5)]
}

const luminance = (rgb: Rgb) => {
  const [r, g, b] = rgb.map((part) => {
    const share = part / 255
    return share <= 0.04045 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4
  }) as [number, number, number]
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** How far apart two colours are to read, from 1 (the same) to 21 (black on white). */
export const contrast = (one: Rgb, two: Rgb) => {
  const [light, dark] = [luminance(one), luminance(two)].sort((a, b) => b - a) as [number, number]
  return (light + 0.05) / (dark + 0.05)
}

const mix = (from: Rgb, to: Rgb, share: number): Rgb => [
  from[0] + (to[0] - from[0]) * share,
  from[1] + (to[1] - from[1]) * share,
  from[2] + (to[2] - from[2]) * share,
]

/** Moves a colour towards another, a little at a time, until it can be read on `on`. */
const untilReadable = (colour: Rgb, towards: Rgb, on: Rgb): Rgb => {
  for (let share = 0; share < 1; share += 0.05) {
    const next = mix(colour, towards, share)
    // Checked as it will be saved, since rounding can lose the last bit of contrast.
    if (contrast(fromHex(toHex(next)), on) >= READABLE) return next
  }
  return towards
}

const saturation = ([r, g, b]: Rgb) => {
  const high = Math.max(r, g, b)
  return high === 0 ? 0 : (high - Math.min(r, g, b)) / high
}

/**
 * The colours of a cover, from its pixels (red, green, blue, alpha for each). Near colours are
 * counted together; the most common wins, with a bias to real colour over white, grey and black,
 * which most covers have somewhere.
 */
export const readCoverColours = (pixels: ArrayLike<number>): CoverColours | null => {
  const groups = new Map<number, { count: number; sum: [number, number, number] }>()
  for (let at = 0; at + 3 < pixels.length; at += 4) {
    if ((pixels[at + 3] ?? 0) < 128) continue
    const rgb = [pixels[at] ?? 0, pixels[at + 1] ?? 0, pixels[at + 2] ?? 0] as const
    const key = ((rgb[0] >> 4) << 8) | ((rgb[1] >> 4) << 4) | (rgb[2] >> 4)
    const group = groups.get(key) ?? { count: 0, sum: [0, 0, 0] }
    group.count += 1
    group.sum = [group.sum[0] + rgb[0], group.sum[1] + rgb[1], group.sum[2] + rgb[2]]
    groups.set(key, group)
  }
  const found = [...groups.values()].map(({ count, sum }) => {
    const rgb: Rgb = [sum[0] / count, sum[1] / count, sum[2] / count]
    return { rgb, count, weight: count * (0.25 + saturation(rgb)) }
  })
  const main = found.sort((a, b) => b.weight - a.weight)[0]
  if (!main) return null
  const colour = fromHex(toHex(main.rgb))
  // The cover's own second colour, when it can be read; otherwise cream or ink, whichever can.
  const second = found.find(
    ({ rgb, count }) => count > main.count / 50 && contrast(rgb, colour) >= READABLE + 0.2,
  )
  const plain = contrast(CREAM, colour) >= contrast(INK, colour) ? CREAM : INK
  return { colour: toHex(colour), ink: toHex(second?.rgb ?? plain) }
}

/** What a book without a readable cover looks like: the app's own deep green. */
export const PLAIN_COVER: CoverColours = { colour: '#0f5a5e', ink: '#f7efdb' }

/** What a book's colour becomes on the screen, in light and in dark. */
export type BookLook = {
  /** The spine and the top of the book's page: the cover's colour, moved until `ink` can be read. */
  colour: string
  ink: string
  /** Buttons and links on a light page, and on a dark one. */
  accentLight: string
  accentDark: string
}

const WHITE: Rgb = [255, 255, 255]
const BLACK: Rgb = [0, 0, 0]
/** The dark page, a little lighter than it is, so an accent stays readable on cards too. */
const DARK_PAGE: Rgb = [34, 37, 43]

/**
 * A book's colours made safe to read, whatever its cover. A pale pink cover would make pale pink
 * buttons nobody can read, so the accent is darkened on a light page and lightened on a dark one.
 */
export const bookLook = (cover: { colour: string | null; ink: string | null }): BookLook => {
  const from = cover.colour && cover.ink ? { colour: cover.colour, ink: cover.ink } : PLAIN_COVER
  const colour = fromHex(from.colour)
  const ink = fromHex(from.ink)
  const towards = contrast(WHITE, colour) >= contrast(BLACK, colour) ? WHITE : BLACK
  return {
    colour: toHex(colour),
    ink: toHex(untilReadable(ink, towards, colour)),
    accentLight: toHex(untilReadable(colour, BLACK, WHITE)),
    accentDark: toHex(untilReadable(colour, WHITE, DARK_PAGE)),
  }
}
