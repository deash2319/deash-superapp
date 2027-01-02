import 'server-only'
import type { AssistantSource } from '@/lib/assistant/assistant.types'
import { alignerAssistantSource } from './aligner'
import { calendarAssistantSource } from './calendar'
import { fitnessAssistantSource } from './fitness'
import { macrosAssistantSource } from './macros'
import { moneyAssistantSource } from './money'
import { nookAssistantSource } from './nook'
import { pinsAssistantSource } from './pins'
import { weddingAssistantSource } from './wedding'

/**
 * Apps whose data the Our Hub assistant can read. An app joins by exporting its source from
 * `index.ts` (built in `server/<slug>.assistant.ts`) and adding one line here. What each may
 * read, and whose, is set by ADR-0013.
 */
export const assistantSources: readonly AssistantSource[] = [
  alignerAssistantSource,
  calendarAssistantSource,
  fitnessAssistantSource,
  macrosAssistantSource,
  moneyAssistantSource,
  nookAssistantSource,
  pinsAssistantSource,
  weddingAssistantSource,
]

/** How many example questions the empty Ask screen shows. */
export const ASK_SUGGESTIONS = 4

/**
 * Example questions for the empty Ask screen: each app's first in turn, then their second, so
 * the screen shows several apps rather than every question from the first one.
 */
export const askSuggestions = (
  sources: readonly AssistantSource[] = assistantSources,
  count = ASK_SUGGESTIONS,
) => {
  const rounds = Math.max(0, ...sources.map((source) => source.suggestions.length))
  return Array.from({ length: rounds }, (_, round) =>
    sources.flatMap((source) => source.suggestions[round] ?? []),
  )
    .flat()
    .slice(0, count)
}
