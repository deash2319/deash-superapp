'use client'

import { useCallback, useMemo, useRef, useState, type ReactNode } from 'react'
import { toast } from '@/lib/ui/toast'
import {
  createMockMoneyCardsContainer,
  type MoneyCardsContainer,
  type MoneyCardsServerActions,
} from '../../server/money-cards.container'
import {
  MoneyCardsContext,
  type MoneyCardsRun,
  type MoneyCardsState,
} from '../hooks/use-money-cards.hook'
import { useMoneyStore } from '../hooks/use-money-store.hook'
import { ERROR_COPY } from './money-store.component'

type MoneyCardsStoreProps = {
  children: ReactNode
  /**
   * The server actions that reach Supabase. Left out: the Cards tab runs on made-up sample
   * cards held in this browser (ADR-0007).
   */
  actions?: MoneyCardsServerActions
}

/**
 * Holds the Cards tab's data for as long as Money is open, so moving between tabs keeps it.
 * Nothing is read until the Cards tab first opens. Sits inside `MoneyStore`, for the names.
 */
export const MoneyCardsStore = ({ children, actions }: MoneyCardsStoreProps) => {
  const { data, today } = useMoneyStore()
  const [app] = useState<MoneyCardsContainer>(
    () => actions ?? createMockMoneyCardsContainer(data.people, today),
  )
  const [state, setState] = useState<MoneyCardsState>({ status: 'idle' })
  // A newer read wins, so a slow first read never replaces the cards a save just read.
  const latestRead = useRef(0)

  const read = useCallback(async () => {
    const attempt = ++latestRead.current
    const cards = await app.getCards()
    if (attempt === latestRead.current) setState({ status: 'ready', data: cards })
  }, [app])

  const load = useCallback(() => {
    setState({ status: 'loading' })
    read().catch((error: unknown) => {
      console.error('money cards: could not load', error instanceof Error ? error.message : error)
      setState({ status: 'failed' })
    })
  }, [read])

  const run: MoneyCardsRun = useCallback(
    async (action, success) => {
      let result: Awaited<ReturnType<typeof action>>
      try {
        result = await action(app)
      } catch (error) {
        console.error('money cards: action failed', error instanceof Error ? error.message : error)
        toast.error(ERROR_COPY['save-failed'])
        return { ok: false, error: 'save-failed' }
      }
      if (!result.ok) {
        toast.error(ERROR_COPY[result.error])
        // Someone else may have changed it meanwhile; show what is there now.
        await read().catch(() => undefined)
        return result
      }
      try {
        await read()
      } catch (error) {
        // It saved; only the refresh failed, so the next change or a reload shows it.
        console.error('money cards: refresh failed', error instanceof Error ? error.message : error)
      }
      const message = typeof success === 'function' ? success(result.value) : success
      if (message) toast(message)
      return result
    },
    [app, read],
  )

  const store = useMemo(() => ({ state, load, run }), [state, load, run])
  return <MoneyCardsContext.Provider value={store}>{children}</MoneyCardsContext.Provider>
}
