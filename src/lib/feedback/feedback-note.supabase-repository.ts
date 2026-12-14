import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'
import type { FeedbackNoteRepository } from './feedback-note.repository'
import {
  FEEDBACK_COLUMNS,
  fromFeedbackNote,
  restoreColumns,
  softDeleteColumns,
  toAuthorNames,
  toFeedbackNote,
  type AuthorNames,
} from './feedback.mappers'

/** What the Supabase repository needs: a client acting as the signed-in person. */
export type FeedbackDb = {
  /** Made per request by the server, so row-level security sees who is asking. */
  client: SupabaseClient
  householdId: string
  /** The signed-in person, recorded on a soft delete and when a note is marked done. */
  userId: string
}

/** A database failure is unexpected, so it throws (standards §3) with where it happened. */
export const feedbackDbError = (what: string, error: { message?: string; code?: string }) =>
  new Error(`feedback: ${what} failed: ${error.message || error.code || 'unknown error'}`)

const membershipSchema = z.object({ household_id: z.string() })

/**
 * The household the signed-in person belongs to, or null when they belong to none.
 * Row-level security only returns the person's own memberships, so no user filter is needed.
 */
export const findFeedbackHouseholdId = async (client: SupabaseClient, userId: string) => {
  const { data, error } = await client
    .schema('core')
    .from('household_members')
    .select('household_id')
    .eq('user_id', userId)
    .eq('is_deleted', false)
    .order('created_at')
    .limit(1)
    .maybeSingle()
  if (error) throw feedbackDbError('find household', error)
  return data ? membershipSchema.parse(data).household_id : null
}

/**
 * Every note of the household in `core.feedback`, whoever wrote it: the table's RLS lets each
 * member read and change all of the household's notes. Reads skip deleted rows.
 */
export const createSupabaseFeedbackNoteRepository = ({
  client,
  householdId,
  userId,
}: FeedbackDb): FeedbackNoteRepository => {
  const table = () => client.schema('core').from('feedback')

  // Names only label the notes, so a failure here shows them without names, not an error.
  const authorNames = async (): Promise<AuthorNames> => {
    const { data, error } = await client
      .schema('core')
      .from('profiles')
      .select('id, display_name')
      .eq('is_deleted', false)
    if (error) {
      console.error('feedback: reading names failed', error.message || error.code)
      return new Map()
    }
    return toAuthorNames(data ?? [])
  }

  return {
    list: async ({ appSlug } = {}) => {
      const query = table()
        .select(FEEDBACK_COLUMNS)
        .eq('household_id', householdId)
        .eq('is_deleted', false)
      // One app's Settings asks for that app's notes only, so other apps' never reach it.
      const scoped = appSlug ? query.eq('app_slug', appSlug) : query
      const [{ data, error }, names] = await Promise.all([
        scoped.order('created_at', { ascending: false }),
        authorNames(),
      ])
      if (error) throw feedbackDbError('list notes', error)
      return data.map((row) => toFeedbackNote(row, names))
    },
    findById: async (id) => {
      const { data, error } = await table()
        .select(FEEDBACK_COLUMNS)
        .eq('id', id)
        .eq('is_deleted', false)
        .maybeSingle()
      if (error) throw feedbackDbError('find note', error)
      return data ? toFeedbackNote(data) : null
    },
    save: async (note) => {
      const { error } = await table().upsert(fromFeedbackNote(note, householdId, userId))
      if (error) throw feedbackDbError('save note', error)
    },
    saveIfNew: async (note) => {
      // ON CONFLICT DO NOTHING: a note already there, even a deleted one, is left as it is.
      const { data, error } = await table()
        .upsert(fromFeedbackNote(note, householdId, userId), {
          onConflict: 'id',
          ignoreDuplicates: true,
        })
        .select('id')
      if (error) throw feedbackDbError('import note', error)
      return (data ?? []).length > 0
    },
    softDelete: async (id) => {
      // DECISION: never DELETE; the row is marked deleted instead — ADR-0003
      const { error } = await table()
        .update(softDeleteColumns(userId, new Date()))
        .eq('id', id)
        .eq('is_deleted', false)
      if (error) throw feedbackDbError('delete note', error)
    },
    restore: async (id) => {
      const { error } = await table().update(restoreColumns()).eq('id', id).eq('is_deleted', true)
      if (error) throw feedbackDbError('restore note', error)
    },
  }
}
