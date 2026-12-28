import type { ReminderBreak } from '../domain/aligner-reminder.entity'
import type { ReminderRepository } from './aligner-reminder.repository'

export type MemoryReminderRow = ReminderBreak & { endedAt: Date | null; isDeleted: boolean }

/** Breaks held in memory for the reminder sender's tests. `all()` shows every row. */
export const createMemoryReminderRepository = (seed: readonly MemoryReminderRow[] = []) => {
  const rows = new Map(seed.map((row) => [row.id, { ...row }]))
  const repository: ReminderRepository = {
    listOpen: async (since) =>
      [...rows.values()]
        .filter(
          (row) =>
            row.endedAt === null && !row.isDeleted && !row.reminded60At && row.startedAt > since,
        )
        .map(({ id, wearerId, startedAt, reminded30At, reminded60At }) => ({
          id,
          wearerId,
          startedAt,
          reminded30At,
          reminded60At,
        })),
    claim: async (breakId, level, at) => {
      const row = rows.get(breakId)
      if (!row || row.endedAt !== null || row.isDeleted || row.reminded60At) return false
      if (level === 30) {
        if (row.reminded30At) return false
        row.reminded30At = at
      } else row.reminded60At = at
      return true
    },
  }
  return { repository, all: () => [...rows.values()] }
}
