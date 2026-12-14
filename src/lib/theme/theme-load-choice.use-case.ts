import type { Result } from '@/lib/result'
import { themeSlugSchema, type ThemeChoice, type ThemeError } from './theme.entity'
import type { ThemePreferenceRepository } from './theme.ports'

type LoadThemeChoiceDeps = { prefs: ThemePreferenceRepository }

/** The person's saved choice for one app; null when they never picked one. */
export const loadThemeChoice =
  ({ prefs }: LoadThemeChoiceDeps) =>
  async (appSlug: string): Promise<Result<ThemeChoice | null, ThemeError>> => {
    const slug = themeSlugSchema.safeParse(appSlug)
    if (!slug.success) return { ok: false, error: 'invalid-input' }
    return { ok: true, value: await prefs.find(slug.data) }
  }
