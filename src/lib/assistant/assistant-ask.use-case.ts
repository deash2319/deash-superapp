import type { Result } from '@/lib/result'
import { answerPrompt, planPrompt, type ReadOutcome } from './assistant-prompts'
import { ASSISTANT_LIMITS } from './assistant.constants'
import type { AiFailure, AssistantAi } from './assistant.ports'
import { z } from 'zod'
import type { AssistantContext, AssistantRead, AssistantSource, ChatTurn } from './assistant.types'

const readPlanSchema = z.object({ reads: z.array(z.string()).max(20) })

type AskDeps = { ai: AssistantAi; sources: readonly AssistantSource[] }

type AskInput = { question: string; history: readonly ChatTurn[]; context: AssistantContext }

export type AssistantReply = {
  text: string
  /** The reads behind the answer, so the screen can say where it looked. */
  looked: readonly { id: string; label: string }[]
}

/** Only reads that exist, each once, and no more than the cap: the AI's plan is not trusted. */
const chooseReads = (available: readonly AssistantRead[], ids: readonly string[]) =>
  [...new Set(ids)]
    .map((id) => available.find((read) => read.id === id))
    .filter((read) => read !== undefined)
    .slice(0, ASSISTANT_LIMITS.readsPerQuestion)

const cut = (text: string, budget: number) =>
  text.length <= budget ? text : `${text.slice(0, Math.max(0, budget))} …(cut short)`

/** Runs the chosen reads; one failing read is reported to the AI instead of failing the answer. */
const runReads = async (reads: readonly AssistantRead[], context: AssistantContext) => {
  const budget = Math.floor(ASSISTANT_LIMITS.dataChars / Math.max(1, reads.length))
  const settled = await Promise.allSettled(reads.map((read) => read.run(context)))
  return settled.map((outcome, index): ReadOutcome => {
    const read = reads[index] as AssistantRead
    if (outcome.status === 'fulfilled') {
      return { read, data: cut(JSON.stringify(outcome.value ?? null), budget) }
    }
    console.error(`assistant read ${read.id} failed`, outcome.reason)
    return { read, data: '"This data could not be read just now."' }
  })
}

/**
 * Answers a question about the household's data in two AI calls: first pick the reads the
 * question needs, then answer from only those. Reads never write.
 */
export const askAssistant =
  ({ ai, sources }: AskDeps) =>
  async ({ question, history, context }: AskInput): Promise<Result<AssistantReply, AiFailure>> => {
    const turns: ChatTurn[] = [
      ...history.slice(-ASSISTANT_LIMITS.historyTurns),
      { role: 'user', text: question },
    ]
    const available = sources.flatMap((source) => source.reads)

    const plan =
      available.length === 0
        ? ({ ok: true, value: { reads: [] } } as const)
        : await ai.generateObject({ system: planPrompt(sources), turns, schema: readPlanSchema })
    if (!plan.ok) return plan

    const chosen = chooseReads(available, plan.value.reads)
    const outcomes = await runReads(chosen, context)
    const answer = await ai.generateText({
      system: answerPrompt(sources, outcomes, context),
      turns,
    })
    if (!answer.ok) return answer

    return {
      ok: true,
      value: {
        text: answer.value.trim(),
        looked: chosen.map(({ id, label }) => ({ id, label })),
      },
    }
  }
