import { createContext, useContext } from 'react'
import type { Result } from '@/lib/result'
import type { MacrosError } from '../../domain/macros.constants'
import type {
  MacrosContainer,
  MacrosMockStart,
  MacrosOverview,
} from '../../server/macros.container'

/** Runs one use case, tells the person how it went and refreshes the data; true when it worked. */
export type MacrosRun = <T>(
  action: (app: MacrosContainer) => Promise<Result<T, MacrosError>>,
  success?: string,
) => Promise<boolean>

type MacrosStore = {
  data: MacrosOverview
  run: MacrosRun
  /** Mock phase only: starts again from the sample data or from nothing. */
  restart: (start: MacrosMockStart) => void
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
  'signed-out': 'Sign in again to use AI counting.',
}
