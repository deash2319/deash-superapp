import { z } from 'zod'

/**
 * The colours to choose from, as OKLCH hue and chroma. Only these, so nothing can become
 * unreadable: `money.theme.css` works every token out from the two numbers at fixed lightness, and
 * its test checks the contrast of each one in light and dark.
 */
export const ACCENTS = [
  { key: 'teal', name: 'Teal', hue: 190, chroma: 0.08 },
  { key: 'green', name: 'Green', hue: 150, chroma: 0.11 },
  { key: 'olive', name: 'Olive', hue: 115, chroma: 0.1 },
  { key: 'bronze', name: 'Bronze', hue: 70, chroma: 0.12 },
  { key: 'rust', name: 'Rust', hue: 35, chroma: 0.15 },
  { key: 'berry', name: 'Berry', hue: 8, chroma: 0.15 },
  { key: 'plum', name: 'Plum', hue: 328, chroma: 0.12 },
  { key: 'violet', name: 'Violet', hue: 295, chroma: 0.15 },
  { key: 'blue', name: 'Blue', hue: 262, chroma: 0.16 },
  { key: 'sky', name: 'Sky', hue: 235, chroma: 0.12 },
  { key: 'cocoa', name: 'Cocoa', hue: 50, chroma: 0.06 },
  { key: 'graphite', name: 'Graphite', hue: 260, chroma: 0.012 },
] as const
export type Accent = (typeof ACCENTS)[number]['key']

/** The parts of Money that have a colour of their own. Settings goes with Mine. */
export const ACCENT_PARTS = ['mine', 'record', 'scan', 'cards'] as const
export type AccentPart = (typeof ACCENT_PARTS)[number]

/** One person's picks. A part left out keeps the colours it was drawn in, exactly. */
export type Accents = Partial<Record<AccentPart, Accent>>

/** The colour of the list that each part's own colours come closest to. */
const OWN_COLOURS: Record<AccentPart, Accent> = {
  mine: 'teal',
  record: 'plum',
  scan: 'blue',
  cards: 'teal',
}

export const accentName = (accent: Accent) => ACCENTS.find(({ key }) => key === accent)?.name ?? ''

export const colourOf = (accents: Accents, part: AccentPart) => accents[part] ?? OWN_COLOURS[part]

/** The picks with one changed. A part's own colour is no pick at all, so it looks as it did. */
export const withAccent = (accents: Accents, part: AccentPart, accent: Accent): Accents => {
  const next = { ...accents, [part]: accent }
  if (accent === OWN_COLOURS[part]) delete next[part]
  return next
}

const accentSchema = z.enum(ACCENTS.map(({ key }) => key))

/**
 * New colours for some parts. A part left out stays as it is saved, because another phone or the
 * laptop may have changed it since this one last looked.
 */
export type AccentChanges = Accents

/** Checks changes that are about to be saved. */
export const accentChangesSchema = z.strictObject({
  mine: accentSchema.optional(),
  record: accentSchema.optional(),
  scan: accentSchema.optional(),
  cards: accentSchema.optional(),
})

export const withAccents = (accents: Accents, changes: AccentChanges): Accents =>
  ACCENT_PARTS.reduce((next, part) => {
    const accent = changes[part]
    return accent ? withAccent(next, part, accent) : next
  }, accents)

/** The changes that give all four parts these colours, whatever they have now. */
export const changesTo = (accents: Accents): AccentChanges =>
  Object.fromEntries(ACCENT_PARTS.map((part) => [part, colourOf(accents, part)]))

/** Saved picks as they can be used now: a part or a colour that is not there any more is left out. */
export const accentsFrom = (saved: unknown): Accents => {
  const picks = z.record(z.string(), z.unknown()).safeParse(saved)
  if (!picks.success) return {}
  return ACCENT_PARTS.reduce<Accents>((accents, part) => {
    const accent = accentSchema.safeParse(picks.data[part])
    return accent.success ? withAccent(accents, part, accent.data) : accents
  }, {})
}

const setOf = (...colours: readonly [Accent, Accent, Accent, Accent]) =>
  ACCENT_PARTS.reduce<Accents>(
    (accents, part, index) => withAccent(accents, part, colours[index] ?? OWN_COLOURS[part]),
    {},
  )

/** Ready-made picks for all four parts at once. */
export const ACCENT_SETS: readonly { name: string; accents: Accents }[] = [
  { name: 'As it was', accents: {} },
  { name: 'Garden', accents: setOf('green', 'olive', 'bronze', 'cocoa') },
  { name: 'Sunset', accents: setOf('rust', 'berry', 'bronze', 'violet') },
  { name: 'Sea', accents: setOf('sky', 'teal', 'blue', 'green') },
  { name: 'Quiet', accents: setOf('graphite', 'graphite', 'graphite', 'graphite') },
]

/** The set that these picks are, or null when they are the person's own mix. */
export const setShown = (accents: Accents) =>
  ACCENT_SETS.find((set) =>
    ACCENT_PARTS.every((part) => colourOf(set.accents, part) === colourOf(accents, part)),
  )?.name ?? null
