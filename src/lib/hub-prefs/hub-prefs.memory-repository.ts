import { DEFAULT_HUB_PREFS, type HubPrefs } from './hub-prefs.entity'
import type { HubPrefsRepository } from './hub-prefs.ports'

export type MemoryHubPrefsRow = HubPrefs & { userId: string; isDeleted: boolean }

/**
 * The port over a list in memory, for tests (ADR-0007). Like RLS, it only sees `userId`'s own
 * row, and skips soft-deleted ones.
 */
export const createMemoryHubPrefsRepository = ({
  userId,
  seed = [],
}: {
  userId: string
  seed?: MemoryHubPrefsRow[]
}) => {
  const rows = seed.map((row) => ({ ...row }))
  const live = () => rows.find((row) => row.userId === userId && !row.isDeleted)
  const change = (update: (prefs: HubPrefs) => HubPrefs) => {
    const row = live()
    if (row) Object.assign(row, update(row))
    else rows.push({ ...update(DEFAULT_HUB_PREFS), userId, isDeleted: false })
  }

  const prefs: HubPrefsRepository = {
    find: async () => {
      const row = live()
      return row ? { look: row.look, widgets: row.widgets } : null
    },
    saveLook: async (look) =>
      change((current) => ({ ...current, look: { ...current.look, ...look } })),
    saveWidgets: async (screen, widgets) =>
      change((current) => ({
        ...current,
        widgets: { ...current.widgets, [screen]: widgets },
      })),
  }

  return { prefs, all: () => rows.map((row) => ({ ...row })) }
}
