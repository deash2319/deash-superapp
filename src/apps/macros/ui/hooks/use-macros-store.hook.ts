import { createContext, useContext } from 'react'
import type { Result } from '@/lib/result'
import type { MacrosError } from '../../domain/macros.constants'
import type { DateKey } from '../../domain/macros-day.entity'
import type {
  MacrosContainer,
  MacrosMockStart,
  MacrosOverview,
} from '../../server/macros.container'

/**
 * What the screens can ask for. On the database it is the server actions, which run the use
 * cases on the server; on sample data it is the same use cases run in the browser. Reading can
 * fail on the database (signed out, no household), so it returns a Result here.
 */
export type MacrosClient = Omit<MacrosContainer, 'getOverview'> & {
  getOverview: (since: DateKey) => Promise<Result<MacrosOverview, MacrosError>>
}

/** Runs one use case, tells the person how it went and refreshes the data; true when it worked. */
export type MacrosRun = <T>(
  action: (app: MacrosClient) => Promise<Result<T, MacrosError>>,
  success?: string,
) => Promise<boolean>

type MacrosStore = {
  data: MacrosOverview
  run: MacrosRun
  /** Sample data only: starts again from the sample or from nothing. Null on the database. */
  restart: ((start: MacrosMockStart) => void) | null
}

export const MacrosStoreContext = createContext<MacrosStore | null>(null)

/** The data every screen shows, and the way to change it. Only holds state for the screens. */
export const useMacrosStore = () => {
  const store = useContext(MacrosStoreContext)
  if (!store) throw new Error('useMacrosStore needs <MacrosStore> around it')
  return store
}

/** What each expected failure means, in words for the person. */
export const MACROS_ERROR_COPY: Record<MacrosError, string> = {
  'invalid-input': 'Something in that entry does not look right.',
  'not-found': 'That food is gone. Try again.',
  'ai-not-configured': 'AI counting is not set up yet. Enter it by hand for now.',
  'ai-busy': 'The AI is busy right now. Try again in a minute, or enter it by hand.',
  'ai-unsure': 'That does not look like food to the AI. Try a clearer photo or a few words.',
  'ai-failed': 'The AI could not count that. Try again, or enter it by hand.',
  'signed-out': 'Sign in again to keep logging.',
  'no-household': 'Your account is not in a household yet, so nothing can be saved.',
}

/** What the person sees when the server could not be reached or the database failed. */
export const MACROS_UNEXPECTED_COPY =
  'That did not go through. Check your connection and try again.'
