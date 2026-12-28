import 'server-only'
import { getViewer } from '@/lib/auth/viewer'
import { getHubContext } from '@/lib/hub-context/hub-context.queries'
import { getWidgetDay } from '@/lib/hub-widgets/hub-widget-day'
import { chooseMood } from './mood-choose.use-case'
import type { Mood } from './mood.entity'
import { createSupabaseMoodRepository } from './mood.supabase-repository'

/** The mood use cases for whoever is signed in, or null when nobody is. */
export const getSignedInMoods = async () => {
  const viewer = await getViewer()
  if (!viewer.ok) return null
  const moods = createSupabaseMoodRepository(viewer.value)
  return { userId: viewer.value.userId, listOn: moods.listOn, choose: chooseMood({ moods }) }
}

export type MoodsToday = {
  own: Mood | null
  /** The other person and their face, if they picked one; null when there is nobody else. */
  other: { name: string; mood: Mood | null } | null
}

/** Both faces for the reader's today. Throws when they can't be read, for the page to say so. */
export const loadMoodsToday = async (): Promise<MoodsToday> => {
  const [app, { today }, hub] = await Promise.all([
    getSignedInMoods(),
    getWidgetDay(),
    getHubContext(),
  ])
  if (!app) throw new Error('moods: read failed: signed-out')
  const entries = await app.listOn(today)
  const moodOf = (id: string) => entries.find((entry) => entry.userId === id)?.mood ?? null
  const partner = hub?.members.find((member) => member.id !== app.userId)
  return {
    own: moodOf(app.userId),
    other: partner ? { name: partner.name || 'Partner', mood: moodOf(partner.id) } : null,
  }
}
