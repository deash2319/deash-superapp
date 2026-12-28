import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'
import { moodSchema } from './mood.entity'
import type { MoodRepository } from './mood.ports'

export type MoodDb = {
  /** Made per request by the server, so row-level security sees who is asking. */
  client: SupabaseClient
  householdId: string
  userId: string
}

const dbError = (what: string, error: { message?: string; code?: string }) =>
  new Error(`moods: ${what} failed: ${error.message || error.code || 'unknown error'}`)

const rowsSchema = z.array(z.object({ user_id: z.string(), mood: moodSchema }))

// Two devices at once can both find no face and both add one; the second hits the live index.
const UNIQUE_VIOLATION = '23505'

/** `core.moods` as the signed-in person: RLS shows the household's and changes only their own. */
export const createSupabaseMoodRepository = ({
  client,
  householdId,
  userId,
}: MoodDb): MoodRepository => {
  const table = () => client.schema('core').from('moods')

  /** Changes the person's live face for a day, and says whether there was one. */
  const change = async (what: string, day: string, columns: Record<string, unknown>) => {
    const { data, error } = await table()
      .update(columns)
      .eq('household_id', householdId)
      .eq('user_id', userId)
      .eq('mood_on', day)
      .eq('is_deleted', false)
      .select('id')
    if (error) throw dbError(what, error)
    return (data ?? []).length > 0
  }

  return {
    listOn: async (day) => {
      const { data, error } = await table()
        .select('user_id, mood')
        .eq('household_id', householdId)
        .eq('mood_on', day)
        .eq('is_deleted', false)
      if (error) throw dbError('list', error)
      return rowsSchema.parse(data).map((row) => ({ userId: row.user_id, mood: row.mood }))
    },
    save: async (day, mood) => {
      if (await change('save', day, { mood })) return
      const { error } = await table().insert({ household_id: householdId, mood_on: day, mood })
      if (!error) return
      if (error.code !== UNIQUE_VIOLATION) throw dbError('add', error)
      await change('save', day, { mood })
    },
    // DECISION: never DELETE; mark the row instead — ADR-0003
    remove: async (day) => {
      await change('remove', day, {
        is_deleted: true,
        deleted_at: new Date().toISOString(),
        deleted_by: userId,
      })
    },
  }
}
