import type { MoodEntry } from './mood.entity'
import type { MoodRepository } from './mood.ports'

export type MemoryMoodRow = MoodEntry & { day: string; isDeleted: boolean }

/** The mood port over a list in memory, for tests (ADR-0007): it writes only `userId`'s own rows. */
export const createMemoryMoodRepository = ({
  userId,
  seed = [],
}: {
  userId: string
  seed?: MemoryMoodRow[]
}) => {
  const rows = seed.map((row) => ({ ...row }))
  const mine = (day: string) =>
    rows.find((row) => row.userId === userId && row.day === day && !row.isDeleted)

  const moods: MoodRepository = {
    listOn: async (day) =>
      rows
        .filter((row) => row.day === day && !row.isDeleted)
        .map(({ userId: person, mood }) => ({ userId: person, mood })),
    save: async (day, mood) => {
      const row = mine(day)
      if (row) row.mood = mood
      else rows.push({ userId, day, mood, isDeleted: false })
    },
    remove: async (day) => {
      const row = mine(day)
      if (row) row.isDeleted = true
    },
  }
  return { moods, all: () => rows.map((row) => ({ ...row })) }
}
