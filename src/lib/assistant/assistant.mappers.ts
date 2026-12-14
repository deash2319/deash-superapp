/**
 * Mappers turn `core.assistant_*` rows (snake_case, dates as text) into chats and messages and
 * back. Rows are checked with zod on the way in, so a changed column shows up as a clear error.
 */
import { z } from 'zod'
import { ASSISTANT_ROLES } from './assistant.constants'
import type { AssistantMessage, AssistantSession } from './assistant-session.entity'
import type { MessageDraft, RunDraft, SessionDraft } from './assistant-session.repository'

export const SESSION_COLUMNS = 'id, title, message_count, last_message_at'

export const MESSAGE_COLUMNS = 'id, position, role, body, reply_to_id, looked, created_at'

const sessionRowSchema = z.object({
  id: z.string(),
  title: z.string(),
  message_count: z.number().int().nonnegative(),
  last_message_at: z.string(),
})

const lookedSchema = z.array(z.object({ id: z.string(), label: z.string() }))

const messageRowSchema = z.object({
  id: z.string(),
  position: z.number().int().positive(),
  role: z.enum(ASSISTANT_ROLES),
  body: z.string(),
  reply_to_id: z.string().nullable(),
  looked: lookedSchema,
  created_at: z.string(),
})

/** A `core.assistant_sessions` row as a chat in the list. */
export const toAssistantSession = (row: unknown): AssistantSession => {
  const parsed = sessionRowSchema.parse(row)
  return {
    id: parsed.id,
    title: parsed.title,
    messageCount: parsed.message_count,
    lastMessageAt: new Date(parsed.last_message_at),
  }
}

/** A `core.assistant_messages` row as a saved turn. */
export const toAssistantMessage = (row: unknown): AssistantMessage => {
  const parsed = messageRowSchema.parse(row)
  return {
    id: parsed.id,
    position: parsed.position,
    role: parsed.role,
    text: parsed.body,
    replyToId: parsed.reply_to_id,
    looked: parsed.looked,
    createdAt: new Date(parsed.created_at),
  }
}

// `owner_id` and `created_by` are left out of every insert: the database fills them in with the
// signed-in person, and row-level security refuses anyone else's.

/** A new chat as the columns to insert. */
export const fromSessionDraft = (draft: SessionDraft, householdId: string) => ({
  household_id: householdId,
  title: draft.title,
  title_source: 'first_question',
  time_zone: draft.timeZone,
})

/** A new message as the columns to insert. */
export const fromMessageDraft = (draft: MessageDraft, householdId: string) => ({
  household_id: householdId,
  session_id: draft.sessionId,
  position: draft.position,
  role: draft.role,
  body: draft.text,
  reply_to_id: draft.replyToId,
  looked: draft.looked.map(({ id, label }) => ({ id, label })),
})

/** An attempt at an answer as the columns to insert. What the reads returned is never kept. */
export const fromRunDraft = (run: RunDraft, householdId: string) => ({
  household_id: householdId,
  session_id: run.sessionId,
  question_id: run.questionId,
  answer_id: run.answerId,
  status: run.status,
  failed_step: run.trace.failedStep,
  error_detail: run.trace.errorDetail?.slice(0, 1000) ?? null,
  prompt_version: run.promptVersion,
  planned_reads: run.trace.plannedReads,
  used_reads: run.trace.usedReads,
  read_results: run.trace.readResults.map(({ id, ok, chars, cut, ms }) => ({
    id,
    ok,
    chars,
    cut,
    ms,
  })),
  plan_ms: run.trace.planMs,
  reads_ms: run.trace.readsMs,
  answer_ms: run.trace.answerMs,
  total_ms: run.trace.totalMs,
})

/** A title the person typed. */
export const renameColumns = (title: string) => ({ title, title_source: 'person' })

/** The columns a soft delete sets (ADR-0003), or clears again for Undo. */
export const deletedColumns = (isDeleted: boolean, userId: string, now: Date) =>
  isDeleted
    ? { is_deleted: true, deleted_at: now.toISOString(), deleted_by: userId }
    : { is_deleted: false, deleted_at: null, deleted_by: null }
