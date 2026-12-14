'use server'

import type { Result } from '@/lib/result'
import {
  themeChoiceSchema,
  themeSlugSchema,
  type ThemeChoice,
  type ThemeError,
} from './theme.entity'
import { getSignedInTheme } from './theme.queries'

// Each action is a door from the phone into the server. Anyone can knock on it directly, so
// each one checks its input with zod first, then who is signed in, before a use case runs.

const invalid = { ok: false, error: 'invalid-input' } as const

/** The signed-in person's saved choice for one app; null when signed out or never picked. */
export const loadThemeChoice = async (
  appSlug: unknown,
): Promise<Result<ThemeChoice | null, ThemeError>> => {
  const slug = themeSlugSchema.safeParse(appSlug)
  if (!slug.success) return invalid
  const app = await getSignedInTheme()
  if (!app) return { ok: true, value: null }
  return app.load(slug.data)
}

/** Keeps the signed-in person's light, dark or follow-the-phone choice for one app. */
export const saveThemeChoice = async (
  appSlug: unknown,
  choice: unknown,
): Promise<Result<null, ThemeError>> => {
  const slug = themeSlugSchema.safeParse(appSlug)
  const parsed = themeChoiceSchema.safeParse(choice)
  if (!slug.success || !parsed.success) return invalid
  const app = await getSignedInTheme()
  if (!app) return { ok: false, error: 'signed-out' }
  return app.save(slug.data, parsed.data)
}
