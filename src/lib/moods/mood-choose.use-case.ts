import type { Result } from '@/lib/result'
import { moodChoiceSchema, type Mood, type MoodError } from './mood.entity'
import type { MoodRepository } from './mood.ports'

/** Sets how the person feels on a day, or takes it back with null. */
export const chooseMood =
  ({ moods }: { moods: MoodRepository }) =>
  async (day: string, mood: Mood | null): Promise<Result<null, MoodError>> => {
    const parsed = moodChoiceSchema.safeParse(mood)
    if (!parsed.success) return { ok: false, error: 'invalid-input' }
    if (parsed.data === null) await moods.remove(day)
    else await moods.save(day, parsed.data)
    return { ok: true, value: null }
  }
