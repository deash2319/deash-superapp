import type { Result } from '@/lib/result'
import { answerPrompt, planPrompt, type ReadOutcome } from './assistant-prompts'
import { ASSISTANT_LIMITS } from './assistant.constants'
import type { AiFailure, AssistantAi } from './assistant.ports'
import { z } from 'zod'
import type { AssistantContext, AssistantRead, AssistantSource, ChatTurn } from './assistant.types'

const readPlanSchema = z.object({ reads: z.array(z.string()).max(20) })

/** Milliseconds from some fixed point; only differences are used. */
export type Clock = () => number

type AskDeps = { ai: AssistantAi; sources: readonly AssistantSource[]; clock?: Clock }

type AskInput = { question: string; history: readonly ChatTurn[]; context: AssistantContext }

export type AssistantReply = {
  text: string
  /** The reads behind the answer, so the screen can say where it looked. */
  looked: readonly { id: string; label: string }[]
}

/** How one read went: never what it returned, which can be private. */
export type ReadResult = { id: string; ok: boolean; chars: number; cut: boolean; ms: number }

/** What happened while answering, kept so a failure can be looked into later. */
export type AskTrace = {
  /** Read ids as the AI asked for them, made-up ones included. */
  plannedReads: string[]
  /** The reads that were actually run. */
  usedReads: string[]
  readResults: ReadResult[]
  failedStep: 'plan' | 'answer' | null
  /** The AI helper's reason, when a step failed. */
  errorDetail: string | null
  /** Null for a step that did not run. */
  planMs: number | null
  readsMs: number | null
  answerMs: number | null
  totalMs: number
}

export type AskOutcome = { result: Result<AssistantReply, AiFailure>; trace: AskTrace }

/** Only reads that exist, each once, and no more than the cap: the AI's plan is not trusted. */
const chooseReads = (available: readonly AssistantRead[], ids: readonly string[]) =>
  [...new Set(ids)]
    .map((id) => available.find((read) => read.id === id))
    .filter((read) => read !== undefined)
    .slice(0, ASSISTANT_LIMITS.readsPerQuestion)

const cut = (text: string, budget: number) =>
  text.length <= budget ? text : `${text.slice(0, Math.max(0, budget))} …(cut short)`

const elapsed = (clock: Clock, since: number) => Math.round(clock() - since)

type RanRead = { outcome: ReadOutcome; result: ReadResult }

/** Runs one read; a failure is reported to the AI instead of failing the answer. */
const runOne = async (
  read: AssistantRead,
  context: AssistantContext,
  budget: number,
  clock: Clock,
): Promise<RanRead> => {
  const startedAt = clock()
  try {
    const json = JSON.stringify((await read.run(context)) ?? null)
    return {
      outcome: { read, data: cut(json, budget) },
      result: {
        id: read.id,
        ok: true,
        chars: json.length,
        cut: json.length > budget,
        ms: elapsed(clock, startedAt),
      },
    }
  } catch (error) {
    console.error(`assistant read ${read.id} failed`, error)
    return {
      outcome: { read, data: '"This data could not be read just now."' },
      result: { id: read.id, ok: false, chars: 0, cut: false, ms: elapsed(clock, startedAt) },
    }
  }
}

/** Runs the chosen reads side by side, sharing the data budget between them. */
const runReads = (reads: readonly AssistantRead[], context: AssistantContext, clock: Clock) => {
  const budget = Math.floor(ASSISTANT_LIMITS.dataChars / Math.max(1, reads.length))
  return Promise.all(reads.map((read) => runOne(read, context, budget, clock)))
}

const EMPTY_TRACE: AskTrace = {
  plannedReads: [],
  usedReads: [],
  readResults: [],
  failedStep: null,
  errorDetail: null,
  planMs: null,
  readsMs: null,
  answerMs: null,
  totalMs: 0,
}

/**
 * Answers a question about the household's data in two AI calls: first pick the reads the
 * question needs, then answer from only those. Reads never write. Returns the answer with a
 * trace of how it went, which never holds the data that was read.
 */
export const askAssistant =
  ({ ai, sources, clock = () => performance.now() }: AskDeps) =>
  async ({ question, history, context }: AskInput): Promise<AskOutcome> => {
    const startedAt = clock()
    const turns: ChatTurn[] = [
      ...history.slice(-ASSISTANT_LIMITS.historyTurns),
      { role: 'user', text: question },
    ]
    const available = sources.flatMap((source) => source.reads)
    const finish = (result: AskOutcome['result'], trace: Omit<AskTrace, 'totalMs'>) => ({
      result,
      trace: { ...trace, totalMs: elapsed(clock, startedAt) },
    })

    // With no app offering data there is nothing to plan, so the first call is skipped.
    const planStartedAt = clock()
    const plan =
      available.length === 0
        ? ({ ok: true, value: { reads: [] as string[] } } as const)
        : await ai.generateObject({ system: planPrompt(sources), turns, schema: readPlanSchema })
    const planMs = available.length === 0 ? null : elapsed(clock, planStartedAt)
    if (!plan.ok) {
      return finish(
        { ok: false, error: plan.error.kind },
        { ...EMPTY_TRACE, planMs, failedStep: 'plan', errorDetail: plan.error.detail ?? null },
      )
    }

    const chosen = chooseReads(available, plan.value.reads)
    const readsStartedAt = clock()
    const ran = await runReads(chosen, context, clock)
    const read = {
      ...EMPTY_TRACE,
      planMs,
      plannedReads: plan.value.reads,
      usedReads: chosen.map(({ id }) => id),
      readResults: ran.map(({ result }) => result),
      readsMs: chosen.length === 0 ? null : elapsed(clock, readsStartedAt),
    }

    const answerStartedAt = clock()
    const answer = await ai.generateText({
      system: answerPrompt(
        sources,
        ran.map(({ outcome }) => outcome),
        context,
      ),
      turns,
    })
    const answered = { ...read, answerMs: elapsed(clock, answerStartedAt) }
    if (!answer.ok) {
      return finish(
        { ok: false, error: answer.error.kind },
        { ...answered, failedStep: 'answer', errorDetail: answer.error.detail ?? null },
      )
    }

    return finish(
      {
        ok: true,
        value: {
          text: answer.value.trim(),
          looked: chosen.map(({ id, label }) => ({ id, label })),
        },
      },
      answered,
    )
  }
