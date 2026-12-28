import type { Result } from '@/lib/result'
import {
  themeChoiceSchema,
  themeSlugSchema,
  type ThemeChoice,
  type ThemeError,
} from './theme.entity'
import type { ThemePreferenceRepository } from './theme.ports'

type SaveThemeChoiceDeps = { prefs: ThemePreferenceRepository }

/** Keeps the person's light, dark or follow-the-phone choice for one app. */
export const saveThemeChoice =
  ({ prefs }: SaveThemeChoiceDeps) =>
  async (appSlug: string, choice: ThemeChoice): Promise<Result<null, ThemeError>> => {
    const slug = themeSlugSchema.safeParse(appSlug)
    const parsed = themeChoiceSchema.safeParse(choice)
    if (!slug.success || !parsed.success) return { ok: false, error: 'invalid-input' }
    await prefs.save(slug.data, parsed.data)
    return { ok: true, value: null }
  }
