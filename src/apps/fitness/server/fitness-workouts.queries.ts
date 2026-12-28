import 'server-only'
import { cache } from 'react'
import { getViewer } from '@/lib/auth/viewer'
import { getHubContext } from '@/lib/hub-context/hub-context.queries'
import type { Workout } from '../domain/fitness-workout.entity'
import { createSupabaseFitnessRepositories } from '../infrastructure/fitness-rows.supabase-repository'

/** The reader's workouts and the other person's, with their name; null without a partner. */
export type BothWorkouts = {
  own: Workout[]
  other: { name: string; workouts: Workout[] } | null
}

/**
 * Both people's workouts and nothing else of their training, read as the person asking, so
 * row-level security decides what is seen (ADR-0013). Read only.
 */
export const loadBothWorkouts = cache(async (): Promise<BothWorkouts> => {
  const viewer = await getViewer()
  if (!viewer.ok) throw new Error(`fitness: read failed: ${viewer.error}`)
  const { client, householdId, userId } = viewer.value
  const workoutsOf = (personId: string) =>
    // Lists read the rows of the id they are given; the client is still the signed-in person's.
    createSupabaseFitnessRepositories(client, { householdId, userId: personId }).workouts.list()
  const hub = await getHubContext()
  const partner = hub?.members.find((member) => member.id !== userId) ?? null
  const [own, theirs] = await Promise.all([
    workoutsOf(userId),
    partner ? workoutsOf(partner.id) : Promise.resolve(null),
  ])
  return {
    own,
    other: partner && theirs ? { name: partner.name || 'Partner', workouts: theirs } : null,
  }
})
