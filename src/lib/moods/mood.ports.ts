import type { Mood, MoodEntry } from './mood.entity'

/** The household's faces (`core.moods`). Everyone's are read; only your own can be set. */
export type MoodRepository = {
  /** Every live face for a `YYYY-MM-DD` day. */
  listOn: (day: string) => Promise<MoodEntry[]>
  /** Sets the signed-in person's face for a day, in place of the one they had. */
  save: (day: string, mood: Mood) => Promise<void>
  /** Takes the signed-in person's face for a day back (soft delete). */
  remove: (day: string) => Promise<void>
}
