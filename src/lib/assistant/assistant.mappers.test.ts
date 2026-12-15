import { describe, expect, it } from 'vitest'
import type { AskTrace } from './assistant-ask.use-case'
import {
  deletedColumns,
  fromMessageDraft,
  fromRunDraft,
  fromSessionDraft,
  renameColumns,
  toAssistantMessage,
  toAssistantSession,
} from './assistant.mappers'

const trace: AskTrace = {
  plannedReads: ['aligner.today', 'made.up'],
  usedReads: ['aligner.today'],
  readResults: [{ id: 'aligner.today', ok: true, chars: 120, cut: false, ms: 40 }],
  failedStep: null,
  errorDetail: null,
  planMs: 300,
  readsMs: 40,
  answerMs: 900,
  totalMs: 1250,
}

describe('toAssistantSession', () => {
  it('reads a chat row', () => {
    expect(
      toAssistantSession({
        id: 's1',
        title: 'Trays',
        message_count: 2,
        last_message_at: '2026-12-14T05:00:00.000Z',
      }),
    ).toEqual({
      id: 's1',
      title: 'Trays',
      messageCount: 2,
      lastMessageAt: new Date('2026-12-14T05:00:00.000Z'),
    })
  })

  it('refuses a row whose columns changed', () => {
    expect(() => toAssistantSession({ id: 's1', title: 'Trays' })).toThrow()
  })
})

describe('toAssistantMessage', () => {
  it('reads an answer row with where it looked', () => {
    expect(
      toAssistantMessage({
        id: 'a1',
        position: 2,
        role: 'assistant',
        body: 'Tray 5.',
        reply_to_id: 'q1',
        looked: [{ id: 'aligner.today', label: 'Aligner Tracker: today' }],
        created_at: '2026-12-14T05:00:00.000Z',
      }),
    ).toEqual({
      id: 'a1',
      position: 2,
      role: 'assistant',
      text: 'Tray 5.',
      replyToId: 'q1',
      looked: [{ id: 'aligner.today', label: 'Aligner Tracker: today' }],
      createdAt: new Date('2026-12-14T05:00:00.000Z'),
    })
  })

  it('refuses an unknown role', () => {
    expect(() =>
      toAssistantMessage({
        id: 'a1',
        position: 1,
        role: 'system',
        body: 'x',
        reply_to_id: null,
        looked: [],
        created_at: '2026-12-14T05:00:00.000Z',
      }),
    ).toThrow()
  })
})

describe('writing rows', () => {
  it('starts a chat in the household, titled from its first question', () => {
    expect(fromSessionDraft({ title: 'Trays', timeZone: 'Asia/Singapore' }, 'h1')).toEqual({
      household_id: 'h1',
      title: 'Trays',
      title_source: 'first_question',
      time_zone: 'Asia/Singapore',
    })
  })

  it('saves a message without owner columns, which the database fills in', () => {
    const columns = fromMessageDraft(
      {
        sessionId: 's1',
        position: 2,
        role: 'assistant',
        text: 'Tray 5.',
        replyToId: 'q1',
        looked: [{ id: 'aligner.today', label: 'Today' }],
      },
      'h1',
    )
    expect(columns).toEqual({
      household_id: 'h1',
      session_id: 's1',
      position: 2,
      role: 'assistant',
      body: 'Tray 5.',
      reply_to_id: 'q1',
      looked: [{ id: 'aligner.today', label: 'Today' }],
    })
    expect(columns).not.toHaveProperty('owner_id')
  })

  it('saves an attempt with its timings and read results, never the data read', () => {
    expect(
      fromRunDraft(
        {
          sessionId: 's1',
          questionId: 'q1',
          answerId: 'a1',
          status: 'answered',
          promptVersion: '2026-12-14',
          trace,
        },
        'h1',
      ),
    ).toEqual({
      household_id: 'h1',
      session_id: 's1',
      question_id: 'q1',
      answer_id: 'a1',
      status: 'answered',
      failed_step: null,
      error_detail: null,
      prompt_version: '2026-12-14',
      planned_reads: ['aligner.today', 'made.up'],
      used_reads: ['aligner.today'],
      read_results: [{ id: 'aligner.today', ok: true, chars: 120, cut: false, ms: 40 }],
      plan_ms: 300,
      reads_ms: 40,
      answer_ms: 900,
      total_ms: 1250,
    })
  })

  it('keeps a failure reason to 1000 characters', () => {
    const columns = fromRunDraft(
      {
        sessionId: 's1',
        questionId: 'q1',
        answerId: null,
        status: 'failed',
        promptVersion: '2026-12-14',
        trace: { ...trace, failedStep: 'answer', errorDetail: 'x'.repeat(1500) },
      },
      'h1',
    )
    expect(columns.error_detail).toHaveLength(1000)
    expect(columns.failed_step).toBe('answer')
  })

  it('marks a title as the person’s own', () => {
    expect(renameColumns('Trays')).toEqual({ title: 'Trays', title_source: 'person' })
  })

  it('sets and clears the soft-delete columns', () => {
    const now = new Date('2026-12-14T05:00:00.000Z')
    expect(deletedColumns(true, 'u1', now)).toEqual({
      is_deleted: true,
      deleted_at: '2026-12-14T05:00:00.000Z',
      deleted_by: 'u1',
    })
    expect(deletedColumns(false, 'u1', now)).toEqual({
      is_deleted: false,
      deleted_at: null,
      deleted_by: null,
    })
  })
})
