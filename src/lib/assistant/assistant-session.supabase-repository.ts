import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'
import type { AssistantHistoryRepository } from './assistant-session.repository'
import {
  MESSAGE_COLUMNS,
  SESSION_COLUMNS,
  deletedColumns,
  fromMessageDraft,
  fromRunDraft,
  fromSessionDraft,
  renameColumns,
  toAssistantMessage,
  toAssistantSession,
} from './assistant.mappers'

/** What the Supabase repository needs: a client acting as the signed-in person. */
export type AssistantHistoryDb = {
  /** Made per request by the server, so row-level security sees who is asking. */
  client: SupabaseClient
  householdId: string
  /** The signed-in person, recorded on a soft delete. */
  userId: string
}

/** A database failure is unexpected, so it throws (standards §3) with where it happened. */
export const assistantHistoryDbError = (what: string, error: { message?: string; code?: string }) =>
  new Error(`assistant history: ${what} failed: ${error.message || error.code || 'unknown error'}`)

const membershipSchema = z.object({ household_id: z.string() })

/**
 * The household the signed-in person belongs to, or null when they belong to none.
 * Row-level security only returns the person's own memberships.
 */
export const findAssistantHouseholdId = async (client: SupabaseClient, userId: string) => {
  const { data, error } = await client
    .schema('core')
    .from('household_members')
    .select('household_id')
    .eq('user_id', userId)
    .eq('is_deleted', false)
    .order('created_at')
    .limit(1)
    .maybeSingle()
  if (error) throw assistantHistoryDbError('find household', error)
  return data ? membershipSchema.parse(data).household_id : null
}

/**
 * The signed-in person's chats in `core.assistant_sessions`, `_messages` and `_runs`. Each
 * table's RLS returns only the person's own rows (ADR-0014); the owner filter here only says
 * the same thing out loud. Reads skip deleted chats.
 */
export const createSupabaseAssistantHistoryRepository = ({
  client,
  householdId,
  userId,
}: AssistantHistoryDb): AssistantHistoryRepository => {
  const sessions = () => client.schema('core').from('assistant_sessions')
  const messages = () => client.schema('core').from('assistant_messages')
  const runs = () => client.schema('core').from('assistant_runs')

  return {
    listSessions: async (limit) => {
      const { data, error } = await sessions()
        .select(SESSION_COLUMNS)
        .eq('owner_id', userId)
        .eq('is_deleted', false)
        .order('last_message_at', { ascending: false })
        .limit(limit)
      if (error) throw assistantHistoryDbError('list chats', error)
      return (data ?? []).map(toAssistantSession)
    },
    findSession: async (id) => {
      const { data, error } = await sessions()
        .select(SESSION_COLUMNS)
        .eq('id', id)
        .eq('owner_id', userId)
        .eq('is_deleted', false)
        .maybeSingle()
      if (error) throw assistantHistoryDbError('find chat', error)
      return data ? toAssistantSession(data) : null
    },
    listMessages: async (sessionId) => {
      const { data, error } = await messages()
        .select(MESSAGE_COLUMNS)
        .eq('session_id', sessionId)
        .eq('owner_id', userId)
        .eq('is_deleted', false)
        .order('position')
      if (error) throw assistantHistoryDbError('list messages', error)
      return (data ?? []).map(toAssistantMessage)
    },
    addSession: async (draft) => {
      const { data, error } = await sessions()
        .insert(fromSessionDraft(draft, householdId))
        .select(SESSION_COLUMNS)
        .single()
      if (error) throw assistantHistoryDbError('start chat', error)
      return toAssistantSession(data)
    },
    addMessage: async (draft) => {
      const { data, error } = await messages()
        .insert(fromMessageDraft(draft, householdId))
        .select(MESSAGE_COLUMNS)
        .single()
      if (error) throw assistantHistoryDbError('save message', error)
      return toAssistantMessage(data)
    },
    addRun: async (run) => {
      const { error } = await runs().insert(fromRunDraft(run, householdId))
      if (error) throw assistantHistoryDbError('save run', error)
    },
    renameSession: async (id, title) => {
      const { data, error } = await sessions()
        .update(renameColumns(title))
        .eq('id', id)
        .eq('owner_id', userId)
        .eq('is_deleted', false)
        .select('id')
      if (error) throw assistantHistoryDbError('rename chat', error)
      return (data ?? []).length > 0
    },
    setSessionDeleted: async (id, isDeleted) => {
      // DECISION: never DELETE; the chat is marked deleted and its messages are kept — ADR-0003
      const { data, error } = await sessions()
        .update(deletedColumns(isDeleted, userId, new Date()))
        .eq('id', id)
        .eq('owner_id', userId)
        .eq('is_deleted', !isDeleted)
        .select('id')
      if (error) throw assistantHistoryDbError(isDeleted ? 'delete chat' : 'restore chat', error)
      return (data ?? []).length > 0
    },
  }
}
