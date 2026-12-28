import { z } from 'zod'
import { ASSISTANT_LIMITS, ASSISTANT_ROLES } from './assistant.constants'

export const chatTurnSchema = z.object({
  role: z.enum(ASSISTANT_ROLES),
  text: z.string().trim().min(1).max(ASSISTANT_LIMITS.turnChars),
})

export type ChatTurn = z.infer<typeof chatTurnSchema>

const isTimeZone = (value: string) => {
  try {
    return Boolean(new Intl.DateTimeFormat('en', { timeZone: value }).resolvedOptions().timeZone)
  } catch {
    return false
  }
}

/**
 * What the Ask screen sends: the new question, and the saved chat it belongs to. Earlier turns
 * are read from the saved chat on the server, never taken from the phone. `retryOf` asks the
 * chat's last question again when it never got an answer.
 */
export const askRequestSchema = z.object({
  sessionId: z.uuid().optional(),
  retryOf: z.uuid().optional(),
  question: z.string().trim().min(1).max(ASSISTANT_LIMITS.questionChars),
  timeZone: z.string().min(1).max(64).refine(isTimeZone),
})

export type AskRequest = z.infer<typeof askRequestSchema>

/** Who is asking and who else is in the household, by display name; null when not known. */
export type AssistantPeople = { asker: string | null; partner: string | null }

/**
 * What every read gets: the moment of the question and the asker's time zone, and who is
 * asking, so answers can say whose data is whose (ADR-0013).
 */
export type AssistantContext = { now: Date; timeZone: string; people?: AssistantPeople }

/**
 * One read-only look at an app's data, run on the server as the signed-in person so the
 * database's row-level security decides what it can see. It returns plain JSON trimmed to
 * what answers need: no ids, file paths or photos.
 */
export type AssistantRead = {
  /** `<slug>.<name>`, unique across apps. */
  id: string
  /** Shown under the answer, e.g. "Aligner Tracker: today". */
  label: string
  /** Tells the AI what this read holds, so it can pick only the reads a question needs. */
  description: string
  run: (context: AssistantContext) => Promise<unknown>
}

/** What an app offers the Our Hub assistant. Apps list theirs in `src/apps/assistant-sources.ts`. */
export type AssistantSource = {
  slug: string
  name: string
  reads: readonly AssistantRead[]
  /** Example questions for the empty Ask screen. */
  suggestions: readonly string[]
}
