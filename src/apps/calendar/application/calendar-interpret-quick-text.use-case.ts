import type { Result } from '@/lib/result'
import {
  quickTextRequestSchema,
  type IntentProposal,
  type QuickTextError,
  type QuickTextRequest,
} from '../domain/calendar-intent.entity'
import type { InterpretQuickTextPort } from './calendar.ports'

type InterpretDeps = { interpreter: InterpretQuickTextPort }

/**
 * Asks the AI what a quick-add line means. It only proposes: the browser checks the answer
 * against the calendar and the person confirms before anything changes.
 */
export const interpretQuickText =
  ({ interpreter }: InterpretDeps) =>
  async (request: QuickTextRequest): Promise<Result<IntentProposal, QuickTextError>> => {
    const parsed = quickTextRequestSchema.safeParse(request)
    if (!parsed.success) return { ok: false, error: 'invalid-input' }
    return interpreter(parsed.data)
  }
