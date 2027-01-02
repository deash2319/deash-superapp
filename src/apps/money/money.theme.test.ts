import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { ACCENTS } from './domain/money-accent.entity'

const css = readFileSync('src/apps/money/money.theme.css', 'utf8')
const formulas = css.slice(css.indexOf("[data-app='money']:has([data-money-colour]),"))
const MODES = ['light', 'dark'] as const
type Mode = (typeof MODES)[number]
type Rgb = [number, number, number]

/** OKLCH to linear sRGB, cut to what a screen can show, as browsers do. */
const linearFrom = (lightness: number, chroma: number, hue: number): Rgb => {
  const a = chroma * Math.cos((hue * Math.PI) / 180)
  const b = chroma * Math.sin((hue * Math.PI) / 180)
  const l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3
  const cut = (value: number) => Math.min(1, Math.max(0, value))
  return [
    cut(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    cut(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    cut(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
  ]
}
const luminance = ([r, g, b]: Rgb) => 0.2126 * r + 0.7152 * g + 0.0722 * b
const contrast = (one: Rgb, other: Rgb) => {
  const [light, dark] = [luminance(one), luminance(other)].sort((a, b) => b - a) as [number, number]
  return (light + 0.05) / (dark + 0.05)
}

/** A token's value in one mode, for one colour, read from the CSS itself. */
const colourOfToken = (token: string, mode: Mode, accent: (typeof ACCENTS)[number]): Rgb => {
  const value = new RegExp(`--${token}:([^;]+);`).exec(formulas)?.[1]?.replace(/\s+/g, ' ').trim()
  if (!value) throw new Error(`no --${token}`)
  const same = /^var\(--([a-z-]+)\)$/.exec(value)?.[1]
  if (same) return colourOfToken(same, mode, accent)
  const sides = /^light-dark\( ?(white|oklch\(.+?var\(--money-hue\)\)), (.+?) ?\)$/.exec(value)
  const side = sides ? sides[mode === 'light' ? 1 : 2] : value
  if (side === 'white') return [1, 1, 1]
  const parts =
    /^oklch\(([\d.]+) (?:calc\(var\(--money-chroma\) \* ([\d.]+)\)|var\(--money-chroma\)) var/.exec(
      side ?? '',
    )
  if (!parts) throw new Error(`cannot read --${token}: ${value}`)
  return linearFrom(Number(parts[1]), accent.chroma * Number(parts[2] ?? 1), accent.hue)
}

/** Every pair of text and what it stands on. */
const TEXT_ON = [
  ['foreground', 'background'],
  ['card-foreground', 'card'],
  ['popover-foreground', 'popover'],
  ['muted-foreground', 'background'],
  ['muted-foreground', 'card'],
  ['primary', 'background'],
  ['primary', 'card'],
  ['primary-foreground', 'primary'],
  ['secondary-foreground', 'secondary'],
  ['muted-foreground', 'secondary'],
  ['accent-foreground', 'accent'],
  ['money-feature-foreground', 'money-feature'],
  ['money-feature-muted', 'money-feature'],
] as const

/** The design's table: lightness, and how much of the chroma, in light and dark. */
const DESIGN = {
  background: [
    [0.968, 0.1],
    [0.19, 0.2],
  ],
  foreground: [
    [0.24, 0.35],
    [0.95, 0.1],
  ],
  card: ['white', [0.245, 0.25]],
  popover: ['white', [0.245, 0.25]],
  primary: [
    [0.45, 1],
    [0.78, 0.75],
  ],
  'primary-foreground': ['white', [0.22, 0.5]],
  secondary: [
    [0.92, 0.24],
    [0.31, 0.35],
  ],
  muted: [
    [0.92, 0.24],
    [0.31, 0.35],
  ],
  accent: [
    [0.92, 0.24],
    [0.31, 0.35],
  ],
  'secondary-foreground': [
    [0.45, 1],
    [0.95, 0.1],
  ],
  'muted-foreground': [
    [0.47, 0.35],
    [0.76, 0.3],
  ],
  border: [
    [0.895, 0.24],
    [0.32, 0.35],
  ],
  input: [
    [0.85, 0.3],
    [0.38, 0.4],
  ],
} as const

describe('the colours people can pick', () => {
  it('follow the formulas of the design', () => {
    const write = (value: 'white' | readonly [number, number]) => {
      if (value === 'white') return value
      const [lightness, share] = value
      const chroma = share === 1 ? 'var(--money-chroma)' : `calc(var(--money-chroma) * ${share})`
      return `oklch(${lightness} ${chroma} var(--money-hue))`
    }
    const tidy = formulas.replace(/\s+/g, ' ').replaceAll('( ', '(').replaceAll(' )', ')')
    for (const [token, [light, dark]] of Object.entries(DESIGN)) {
      expect(tidy).toContain(` --${token}: light-dark(${write(light)}, ${write(dark)});`)
    }
  })

  it('are the same twelve in the theme as in the list', () => {
    const inTheme = [
      ...css.matchAll(
        /data-money-sample='([a-z]+)'\] \{\s*--money-hue: ([\d.]+);\s*--money-chroma: ([\d.]+);/g,
      ),
    ].map(([, key, hue, chroma]) => ({ key, hue: Number(hue), chroma: Number(chroma) }))
    expect(inTheme).toEqual(ACCENTS.map(({ key, hue, chroma }) => ({ key, hue, chroma })))
  })

  it.each(ACCENTS.flatMap((accent) => MODES.map((mode) => ({ ...accent, accent, mode }))))(
    '$name keeps text readable in $mode',
    ({ accent, mode }) => {
      for (const [text, surface] of TEXT_ON) {
        const ratio = contrast(
          colourOfToken(text, mode, accent),
          colourOfToken(surface, mode, accent),
        )
        expect(ratio, `${text} on ${surface}`).toBeGreaterThanOrEqual(4.5)
      }
    },
  )

  it.each(ACCENTS)('$name keeps buttons and links readable on glass', (accent) => {
    // Glass's own sheets and forms (`src/lib/glass/glass.css`): `--popover` in light and dark.
    const glass = { light: [0.92, 0.95, 0.98], dark: [0.0065, 0.0122, 0.0252] } as const
    for (const mode of MODES) {
      const ratio = contrast(colourOfToken('primary', mode, accent), [...glass[mode]])
      expect(ratio, mode).toBeGreaterThanOrEqual(4.5)
    }
  })

  it('never changes the red of what is over budget or deleted', () => {
    expect(formulas.slice(0, formulas.indexOf('}'))).not.toMatch(/--destructive|--money-over/)
  })
})

const fromHex = (hex: string): Rgb =>
  [1, 3, 5].map((at) => {
    const value = parseInt(hex.slice(at, at + 2), 16) / 255
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
  }) as Rgb

describe('the camera on Scan', () => {
  it('has words and marks that stand out in every look', () => {
    const colourOf = (token: string) =>
      fromHex(new RegExp(`--${token}: (#\\w{6});`).exec(css)?.[1] ?? '')
    expect(contrast(colourOf('money-camera-mark'), colourOf('money-camera'))).toBeGreaterThan(4.5)
  })
})

describe('friends’ avatars', () => {
  const letter = /--money-friend-letter: (#\w{6})/.exec(css)?.[1] ?? ''

  it.each([0, 1, 2, 3, 4, 5])('colour %i keeps the letter readable, light and dark', (colour) => {
    const pair = new RegExp(`--money-friend-${colour}: light-dark\\((#\\w{6}), (#\\w{6})\\)`)
    const [, light = '', dark = ''] = pair.exec(css) ?? []
    for (const hex of [light, dark]) {
      expect(contrast(fromHex(hex), fromHex(letter)), hex).toBeGreaterThanOrEqual(4.5)
    }
  })
})
