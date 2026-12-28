import type { Result } from '@/lib/result'
import type {
  IntentProposal,
  QuickTextError,
  QuickTextRequest,
} from '../domain/calendar-intent.entity'

/** Why the AI could not read a line, from the adapter's side. */
export type InterpretError = Extract<
  QuickTextError,
  'not-configured' | 'busy' | 'unsure' | 'failed'
>

/**
 * Reads one quick-add line into a proposed action. The real one asks Gemini on the server
 * (ADR-0002); tests pass a fake. It must never be built in the browser, because it holds the key.
 */
export type InterpretQuickTextPort = (
  request: QuickTextRequest,
) => Promise<Result<IntentProposal, InterpretError>>

/** Makes ids for new rows, so the browser and the database agree on them. */
export type NewId = () => string

/** The current time; tests pass a fixed one. */
export type Clock = () => Date
