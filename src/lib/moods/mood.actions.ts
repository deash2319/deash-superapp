'use server'

import { getWidgetDay } from '@/lib/hub-widgets/hub-widget-day'
import type { Result } from '@/lib/result'
import { moodChoiceSchema, type MoodError } from './mood.entity'
import { getSignedInMoods } from './mood.queries'

/**
 * Sets how the signed-in person feels today, or takes it back with null. The day is worked out
 * here from their time zone, never taken from the browser.
 */
export const saveMoodToday = async (mood: unknown): Promise<Result<null, MoodError>> => {
  const parsed = moodChoiceSchema.safeParse(mood)
  if (!parsed.success) return { ok: false, error: 'invalid-input' }
  const app = await getSignedInMoods()
  if (!app) return { ok: false, error: 'signed-out' }
  const { today } = await getWidgetDay()
  return app.choose(today, parsed.data)
}
