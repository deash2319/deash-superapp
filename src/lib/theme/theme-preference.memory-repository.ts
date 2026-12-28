import type { ThemeChoice } from './theme.entity'
import type { ThemePreferenceRepository } from './theme.ports'

/** A preferences row as the memory repository keeps it. */
export type MemoryThemeRow = {
  userId: string
  appSlug: string
  theme: ThemeChoice
  isDeleted: boolean
}

type MemoryThemeOptions = {
  /** The person whose session reads and saves. */
  userId: string
  seed?: MemoryThemeRow[]
}

/**
 * The theme port over a list held in memory, for tests (ADR-0007). Like RLS, it only reads and
 * writes `userId`'s own rows, and skips soft-deleted ones.
 */
export const createMemoryThemeRepository = ({ userId, seed = [] }: MemoryThemeOptions) => {
  const rows: MemoryThemeRow[] = seed.map((row) => ({ ...row }))
  const mine = (appSlug: string) =>
    rows.find((row) => !row.isDeleted && row.userId === userId && row.appSlug === appSlug)

  const prefs: ThemePreferenceRepository = {
    find: async (appSlug) => mine(appSlug)?.theme ?? null,
    save: async (appSlug, theme) => {
      const existing = mine(appSlug)
      if (existing) {
        existing.theme = theme
        return
      }
      rows.push({ userId, appSlug, theme, isDeleted: false })
    },
  }

  /** Every row, deleted ones too, for tests to look at. */
  const all = () => rows.map((row) => ({ ...row }))

  return { prefs, all }
}
