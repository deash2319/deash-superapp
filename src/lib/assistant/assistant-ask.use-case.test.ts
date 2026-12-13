import { describe, expect, it, vi } from 'vitest'
import { askAssistant } from './assistant-ask.use-case'
import { ASSISTANT_LIMITS } from './assistant.constants'
import type { AiFailure, AiPrompt, AssistantAi } from './assistant.ports'
import type { AssistantRead, AssistantSource } from './assistant.types'
import type { Result } from '@/lib/result'

const context = { now: new Date('2026-12-12T10:00:00Z'), timeZone: 'Asia/Singapore' }

const read = (id: string, data: unknown): AssistantRead => ({
  id,
  label: `Label ${id}`,
  description: `Holds ${id}`,
  run: vi.fn(async () => data),
})

const source = (reads: AssistantRead[]): AssistantSource => ({
  slug: 'demo',
  name: 'Demo',
  reads,
  suggestions: [],
})

type FakeOptions = {
  plan?: Result<{ reads: string[] }, AiFailure>
  answer?: Result<string, AiFailure>
}

/** Records every prompt; the plan is validated by the real schema the use case passes. */
const fakeAi = ({ plan, answer }: FakeOptions = {}) => {
  const objectPrompts: AiPrompt[] = []
  const textPrompts: AiPrompt[] = []
  const ai: AssistantAi = {
    generateObject: async (prompt) => {
      objectPrompts.push(prompt)
      const result = plan ?? { ok: true, value: { reads: [] } }
      if (!result.ok) return result
      const parsed = prompt.schema.safeParse(result.value)
      return parsed.success ? { ok: true, value: parsed.data } : { ok: false, error: 'failed' }
    },
    generateText: async (prompt) => {
      textPrompts.push(prompt)
      return answer ?? { ok: true, value: '  You are on tray 5.  ' }
    },
  }
  return { ai, objectPrompts, textPrompts }
}

describe('askAssistant', () => {
  it('runs only the reads the plan picked and answers from them', async () => {
    const today = read('demo.today', { tray: 5 })
    const recent = read('demo.recent', { secret: 'not needed' })
    const { ai, objectPrompts, textPrompts } = fakeAi({
      plan: { ok: true, value: { reads: ['demo.today'] } },
    })

    const result = await askAssistant({ ai, sources: [source([today, recent])] })({
      question: 'Which tray?',
      history: [],
      context,
    })

    expect(result).toEqual({
      ok: true,
      value: {
        text: 'You are on tray 5.',
        looked: [{ id: 'demo.today', label: 'Label demo.today' }],
      },
    })
    expect(today.run).toHaveBeenCalledWith(context)
    expect(recent.run).not.toHaveBeenCalled()
    expect(objectPrompts[0]?.system).toContain('demo.recent: Holds demo.recent')
    expect(textPrompts[0]?.system).toContain('{"tray":5}')
    expect(textPrompts[0]?.system).not.toContain('not needed')
  })

  it('ignores reads the plan made up, repeats, and anything past the cap', async () => {
    const reads = Array.from({ length: 5 }, (_, index) => read(`demo.r${index}`, index))
    const { ai } = fakeAi({
      plan: {
        ok: true,
        value: { reads: ['made.up', 'demo.r0', 'demo.r0', 'demo.r1', 'demo.r2', 'demo.r3'] },
      },
    })

    const result = await askAssistant({ ai, sources: [source(reads)] })({
      question: 'Everything?',
      history: [],
      context,
    })

    expect(result.ok && result.value.looked.map((looked) => looked.id)).toEqual(
      ['demo.r0', 'demo.r1', 'demo.r2'].slice(0, ASSISTANT_LIMITS.readsPerQuestion),
    )
    expect(reads[3]?.run).not.toHaveBeenCalled()
  })

  it('sends recent history and the new question as the conversation', async () => {
    const history = Array.from({ length: 12 }, (_, index) => ({
      role: index % 2 === 0 ? ('user' as const) : ('assistant' as const),
      text: `turn ${index}`,
    }))
    const { ai, textPrompts } = fakeAi()

    await askAssistant({ ai, sources: [source([read('demo.a', 1)])] })({
      question: 'And last week?',
      history,
      context,
    })

    const turns = textPrompts[0]?.turns ?? []
    expect(turns).toHaveLength(ASSISTANT_LIMITS.historyTurns + 1)
    expect(turns.at(-1)).toEqual({ role: 'user', text: 'And last week?' })
    expect(turns[0]).toEqual(history[12 - ASSISTANT_LIMITS.historyTurns])
  })

  it('skips planning when no app offers data', async () => {
    const { ai, objectPrompts, textPrompts } = fakeAi()

    const result = await askAssistant({ ai, sources: [] })({ question: 'Hi', history: [], context })

    expect(result.ok).toBe(true)
    expect(objectPrompts).toHaveLength(0)
    expect(textPrompts[0]?.system).toContain('No app data was read for this question.')
  })

  it('tells the AI when a read fails instead of failing the answer', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const broken: AssistantRead = {
      ...read('demo.broken', null),
      run: async () => Promise.reject(new Error('down')),
    }
    const { ai, textPrompts } = fakeAi({ plan: { ok: true, value: { reads: ['demo.broken'] } } })

    const result = await askAssistant({ ai, sources: [source([broken])] })({
      question: 'Status?',
      history: [],
      context,
    })

    expect(result.ok).toBe(true)
    expect(textPrompts[0]?.system).toContain('could not be read')
    vi.restoreAllMocks()
  })

  it('cuts data that is too long', async () => {
    const huge = read('demo.huge', 'x'.repeat(ASSISTANT_LIMITS.dataChars * 2))
    const { ai, textPrompts } = fakeAi({ plan: { ok: true, value: { reads: ['demo.huge'] } } })

    await askAssistant({ ai, sources: [source([huge])] })({
      question: 'All?',
      history: [],
      context,
    })

    expect(textPrompts[0]?.system).toContain('(cut short)')
    expect((textPrompts[0]?.system.length ?? 0) < ASSISTANT_LIMITS.dataChars + 3000).toBe(true)
  })

  it.each(['not-configured', 'rate-limited', 'failed'] as const)(
    'passes on a %s failure from planning',
    async (failure) => {
      const { ai, textPrompts } = fakeAi({ plan: { ok: false, error: failure } })

      const result = await askAssistant({ ai, sources: [source([read('demo.a', 1)])] })({
        question: 'Q',
        history: [],
        context,
      })

      expect(result).toEqual({ ok: false, error: failure })
      expect(textPrompts).toHaveLength(0)
    },
  )

  it('passes on a failure from answering', async () => {
    const { ai } = fakeAi({ answer: { ok: false, error: 'rate-limited' } })

    const result = await askAssistant({ ai, sources: [] })({ question: 'Q', history: [], context })

    expect(result).toEqual({ ok: false, error: 'rate-limited' })
  })

  it("tells the AI the time in the asker's time zone", async () => {
    const { ai, textPrompts } = fakeAi()

    await askAssistant({ ai, sources: [] })({ question: 'Q', history: [], context })

    expect(textPrompts[0]?.system).toContain('18:00')
    expect(textPrompts[0]?.system).toContain('Asia/Singapore')
  })
})
