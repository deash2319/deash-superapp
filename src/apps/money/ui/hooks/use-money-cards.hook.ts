import { createContext, useContext, useEffect } from 'react'
import type { Result } from '@/lib/result'
import type { MoneyError } from '../../domain/money.constants'
import type { MoneyCards, MoneyCardsContainer } from '../../server/money-cards.container'

/** Runs one Cards use case, says how it went and reads the cards again. */
export type MoneyCardsRun = <T>(
  action: (app: MoneyCardsContainer) => Promise<Result<T, MoneyError>>,
  success?: string | ((value: T) => string),
) => Promise<Result<T, MoneyError>>

export type MoneyCardsState =
  { status: 'idle' | 'loading' } | { status: 'failed' } | { status: 'ready'; data: MoneyCards }

export type MoneyCardsStore = {
  state: MoneyCardsState
  /** Reads the cards; the Cards tab calls it when it opens. */
  load: () => void
  run: MoneyCardsRun
}

export const MoneyCardsContext = createContext<MoneyCardsStore | null>(null)

/** The Cards tab's data, read the first time a screen asks for it. */
export const useMoneyCards = () => {
  const store = useContext(MoneyCardsContext)
  if (!store) throw new Error('useMoneyCards needs <MoneyCardsStore> around it')
  const { state, load } = store
  useEffect(() => {
    if (state.status === 'idle') load()
  }, [state.status, load])
  return store
}
