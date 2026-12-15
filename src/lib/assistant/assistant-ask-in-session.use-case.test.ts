import { describe, expect, it, vi } from 'vitest'
import { askInSession, type Ask } from './assistant-ask-in-session.use-case'
import type { AskOutcome, AskTrace } from './assistant-ask.use-case'
import { createMemoryAssistantHistoryRepository } from './assistant-session.memory-repository'

const trace: AskTrace = {
  plannedReads: ['aligner.today'],
  usedReads: ['aligner.today'],
  readResults: [{ id: 'aligner.today', ok: true, chars: 20, cut: false, ms: 5 }],
  failedStep: null,
  errorDetail: null,
  planMs: 10,
  readsMs: 5,
  answerMs: 20,
  totalMs: 40,
}

const looked = [{ id: 'aligner.today', label: 'Aligner Tracker: today' }]
const answered = (text: string): AskOutcome => ({
  result: { ok: true, value: { text, looked } },
  trace,
})
const rateLimited: AskOutcome = {
  result: { ok: false, error: 'rate-limited' },
  trace: { ...trace, failedStep: 'answer', errorDetail: 'rate-limited: 429' },
}

const context = { now: new Date('2026-12-14T05:00:00.000Z'), timeZone: 'Asia/Singapore' }

const setup = (...outcomes: AskOutcome[]) => {
  let next = 0
  const history = createMemoryAssistantHistoryRepository({ newId: () => `id-${++next}` })
  const ask = vi.fn<Ask>()
  for (const outcome of outcomes) ask.mockResolvedValueOnce(outcome)
  return { history, ask, run: askInSession({ history, ask, promptVersion: 'v1' }) }
}

describe('askInSession', () => {
  it('starts a chat titled from the first question and saves the question and answer', async () => {
    const { history, ask, run } = setup(answered('Tray 5.'))

    const result = await run({ question: 'Which tray?', context })

    expect(result).toEqual({
      ok: true,
      value: {
        sessionId: 'id-1',
        questionId: 'id-2',
        reply: { ok: true, value: { text: 'Tray 5.', looked } },
      },
    })
    expect(ask).toHaveBeenCalledWith({ question: 'Which tray?', history: [], context })
    expect((await history.findSession('id-1'))?.title).toBe('Which tray?')
    expect(await history.listMessages('id-1')).toMatchObject([
      { id: 'id-2', position: 1, role: 'user', text: 'Which tray?', replyToId: null },
      { id: 'id-3', position: 2, role: 'assistant', text: 'Tray 5.', replyToId: 'id-2', looked },
    ])
    expect(history.runs()).toEqual([
      {
        sessionId: 'id-1',
        questionId: 'id-2',
        answerId: 'id-3',
        status: 'answered',
        promptVersion: 'v1',
        trace,
      },
    ])
  })

  it('sends earlier answered turns from the saved chat with a follow-up', async () => {
    const { ask, run } = setup(answered('Tray 5.'), answered('Yes.'))
    const first = await run({ question: 'Which tray?', context })
    if (!first.ok) throw new Error('expected a chat')

    await run({ sessionId: first.value.sessionId, question: 'On time?', context })

    expect(ask).toHaveBeenLastCalledWith({
      question: 'On time?',
      history: [
        { role: 'user', text: 'Which tray?' },
        { role: 'assistant', text: 'Tray 5.' },
      ],
      context,
    })
  })

  it('keeps the question and records the failure when the AI fails', async () => {
    const { history, run } = setup(rateLimited)

    const result = await run({ question: 'Which tray?', context })

    expect(result).toMatchObject({
      ok: true,
      value: { reply: { ok: false, error: 'rate-limited' } },
    })
    expect(await history.listMessages('id-1')).toHaveLength(1)
    expect(history.runs()[0]).toMatchObject({
      answerId: null,
      status: 'rate-limited',
      trace: { failedStep: 'answer', errorDetail: 'rate-limited: 429' },
    })
  })

  it('asks the last unanswered question again without saving it twice', async () => {
    const { history, ask, run } = setup(answered('Tray 5.'), rateLimited, answered('Yes.'))
    const first = await run({ question: 'Which tray?', context })
    if (!first.ok) throw new Error('expected a chat')
    const sessionId = first.value.sessionId
    const failed = await run({ sessionId, question: 'On time?', context })
    if (!failed.ok) throw new Error('expected a chat')

    const retried = await run({
      sessionId,
      retryOf: failed.value.questionId,
      question: 'ignored',
      context,
    })

    expect(retried).toMatchObject({ ok: true, value: { questionId: failed.value.questionId } })
    expect(ask).toHaveBeenLastCalledWith(
      expect.objectContaining({
        question: 'On time?',
        history: [
          { role: 'user', text: 'Which tray?' },
          { role: 'assistant', text: 'Tray 5.' },
        ],
      }),
    )
    expect((await history.listMessages(sessionId)).map((m) => [m.position, m.text])).toEqual([
      [1, 'Which tray?'],
      [2, 'Tray 5.'],
      [3, 'On time?'],
      [4, 'Yes.'],
    ])
    expect(history.runs().map((r) => r.status)).toEqual(['answered', 'rate-limited', 'answered'])
  })

  it('refuses a retry of a question that was answered or is not the last one', async () => {
    const { ask, run } = setup(answered('Tray 5.'))
    const first = await run({ question: 'Which tray?', context })
    if (!first.ok) throw new Error('expected a chat')

    const retried = await run({
      sessionId: first.value.sessionId,
      retryOf: first.value.questionId,
      question: 'Which tray?',
      context,
    })

    expect(retried).toEqual({ ok: false, error: 'not-found' })
    expect(ask).toHaveBeenCalledTimes(1)
  })

  it("reads a chat that is not there, or is someone else's, as not found", async () => {
    const { history, ask, run } = setup()

    expect(await run({ sessionId: 'nope', question: 'Hi', context })).toEqual({
      ok: false,
      error: 'not-found',
    })
    expect(ask).not.toHaveBeenCalled()
    expect(await history.listSessions(10)).toEqual([])
  })

  it('still returns the answer when the attempt cannot be recorded', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const { history, run } = setup(answered('Tray 5.'))
    history.addRun = async () => Promise.reject(new Error('down'))

    const result = await run({ question: 'Which tray?', context })

    expect(result).toMatchObject({ ok: true, value: { reply: { ok: true } } })
    expect(error).toHaveBeenCalled()
    error.mockRestore()
  })

  it('cuts an answer longer than a message can hold', async () => {
    const { history, run } = setup(answered('a'.repeat(5000)))
    await run({ question: 'Long?', context })
    expect((await history.listMessages('id-1'))[1]?.text).toHaveLength(4000)
  })
})
