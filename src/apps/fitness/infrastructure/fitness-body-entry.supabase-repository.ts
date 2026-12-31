import { z } from 'zod'
import type { BodyEntryRepository } from '../application/fitness-body-entry.repository'
import type { BodyEntry } from '../domain/fitness-body-entry.entity'
import { BODY_PARTS, FEELINGS, INJURY_SIDES } from '../domain/fitness.constants'
import {
  PAGE_SIZE,
  type FitnessDbContext,
  type FitnessSupabase,
} from './fitness-rows.supabase-repository'

const fail = (action: string, error: { message?: string; code?: string }) =>
  new Error(
    `fitness.body_entries ${action} failed: ${error.message || error.code || 'unknown error'}`,
  )

export const BODY_ENTRY_COLUMNS =
  'id, owner_id, felt_on, body_feelings (part, side, feeling, is_deleted)'

const bodyEntryRowSchema = z.object({
  id: z.string(),
  owner_id: z.string(),
  felt_on: z.string(),
  body_feelings: z.array(
    z.object({
      part: z.enum(BODY_PARTS),
      side: z.enum(INJURY_SIDES),
      feeling: z.enum(FEELINGS),
      is_deleted: z.boolean(),
    }),
  ),
})

export const toBodyEntry = (input: unknown): BodyEntry => {
  const row = bodyEntryRowSchema.parse(input)
  return {
    id: row.id,
    personId: row.owner_id,
    feltOn: row.felt_on,
    marks: row.body_feelings
      .filter((feeling) => !feeling.is_deleted)
      .map(({ part, side, feeling }) => ({ part, side, feeling })),
  }
}

/** The signed-in person's check-ins, through their own session: RLS keeps them private. */
export const createSupabaseBodyEntries = (
  client: FitnessSupabase,
  { householdId, userId }: FitnessDbContext,
): BodyEntryRepository => ({
  list: async () => {
    const entries: BodyEntry[] = []
    for (let from = 0; ; from += PAGE_SIZE) {
      const { data, error } = await client
        .schema('fitness')
        .from('body_entries')
        .select(BODY_ENTRY_COLUMNS)
        .eq('household_id', householdId)
        .eq('owner_id', userId)
        .eq('is_deleted', false)
        .order('felt_on', { ascending: false })
        .range(from, from + PAGE_SIZE - 1)
      if (error) throw fail('list', error)
      entries.push(...(data ?? []).map(toBodyEntry))
      if (!data || data.length < PAGE_SIZE) return entries
    }
  },
  save: async (entry, injuries = []) => {
    // One database function, so the entry, its feelings and new injuries are saved together.
    const { error } = await client.schema('fitness').rpc('save_body_entry', {
      p_household_id: householdId,
      p_felt_on: entry.feltOn,
      p_feelings: entry.marks,
      p_injuries: injuries.map(({ area, side, level }) => ({ area, side, level })),
    })
    if (error) throw fail('save', error)
  },
})
