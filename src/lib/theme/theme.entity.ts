import { z } from 'zod'

/** Expected failures: bad input, or nobody signed in (the sign-in screen also loads themes). */
export type ThemeError = 'invalid-input' | 'signed-out'

/** Follow the phone's setting, or always light, or always dark. */
export const themeChoiceSchema = z.enum(['system', 'light', 'dark'])

export type ThemeChoice = z.output<typeof themeChoiceSchema>

/** An app's slug, or `shell` for Our Hub. Same rule as the database check on app slugs. */
export const themeSlugSchema = z.string().regex(/^[a-z][a-z0-9]*$/)

/** Where this phone keeps its copy of one app's choice, so the first paint is right. */
export const themeStorageKey = (slug: string) => `theme:${slug}`

/** A stored or sent value as a choice; anything unknown follows the phone. */
export const parseThemeChoice = (value: unknown): ThemeChoice => {
  const parsed = themeChoiceSchema.safeParse(value)
  return parsed.success ? parsed.data : 'system'
}

/** The `data-theme` value on `<html>`, or null for "follow the phone" (no attribute). */
export const themeAttribute = (choice: ThemeChoice) => (choice === 'system' ? null : choice)

/** Which app a page belongs to: its first path segment when that is an app, else Our Hub. */
export const themeSlugForPath = (path: string, appSlugs: readonly string[]) => {
  const segment = path.split('/')[1] ?? ''
  return appSlugs.includes(segment) ? segment : 'shell'
}
