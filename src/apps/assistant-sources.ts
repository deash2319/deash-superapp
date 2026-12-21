import 'server-only'
import type { AssistantSource } from '@/lib/assistant/assistant.types'
import { alignerAssistantSource } from './aligner'
import { calendarAssistantSource } from './calendar'

/**
 * Apps whose data the Our Hub assistant can read. An app joins by exporting its source from
 * `index.ts` (built in `server/<slug>.assistant.ts`) and adding one line here.
 */
export const assistantSources: readonly AssistantSource[] = [
  alignerAssistantSource,
  calendarAssistantSource,
]
