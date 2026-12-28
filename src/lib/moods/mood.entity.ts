import { z } from 'zod'

/** The five faces, 1 (rough) to 5 (great). The number is what is saved. */
export const MOODS = [1, 2, 3, 4, 5] as const
export type Mood = (typeof MOODS)[number]

export const MOOD_LABELS: Record<Mood, string> = {
  1: 'Rough',
  2: 'Low',
  3: 'Okay',
  4: 'Good',
  5: 'Great',
}

export const moodSchema = z.literal(MOODS)

/** A face, or null to take today's back. */
export const moodChoiceSchema = moodSchema.nullable()

/** One person's face for one day. */
export type MoodEntry = { userId: string; mood: Mood }

export type MoodError = 'invalid-input' | 'signed-out'
