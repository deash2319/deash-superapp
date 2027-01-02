'use client'

import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react'
import type { Result } from '@/lib/result'
import { useHubContext } from '@/lib/hub-context/hub-context.provider'
import { toast } from '@/lib/ui/toast'
import {
  accentsFrom,
  withAccents,
  type AccentChanges,
  type Accents,
} from '../../domain/money-accent.entity'
import type { MoneyError } from '../../domain/money.constants'

/** Answers every pick as it is now, also those changed on another device. */
export type SaveAccents = (changes: AccentChanges) => Promise<Result<Accents, MoneyError>>

export type MoneyColours = {
  accents: Accents
  /** Shows these colours at once and saves them; without a connection it goes back and says so. */
  choose: (changes: AccentChanges) => void
}

/** The colours the signed-in person picked, for every screen of Money. */
export const MoneyColoursContext = createContext<MoneyColours | null>(null)

/**
 * The last pick in this tab. Coming back to Money from the hub can show a page kept from before
 * the pick, with the older colours in it.
 */
let lastPick: { userId: string; accents: Accents } | null = null

/** Holds the picks, starting from what was read with the page on the server (ADR-0015). */
export const useMoneyColoursState = (save: SaveAccents): MoneyColours => {
  const hub = useHubContext()
  const userId = hub?.userId ?? null
  const [accents, setAccents] = useState<Accents>(() =>
    lastPick && lastPick.userId === userId ? lastPick.accents : accentsFrom(hub?.accents.money),
  )
  /** What the database is known to have: a pick that could not be saved goes back to this. */
  const saved = useRef(accents)
  const picks = useRef(0)

  const choose = useCallback(
    (changes: AccentChanges) => {
      const pick = (picks.current += 1)
      const show = (shown: Accents) => {
        setAccents(shown)
        lastPick = userId === null ? null : { userId, accents: shown }
      }
      show(withAccents(accents, changes))
      void save(changes)
        .catch((error: unknown) => {
          console.error(
            'money: save colours failed',
            error instanceof Error ? error.message : error,
          )
          return null
        })
        .then((result) => {
          if (result?.ok) saved.current = result.value
          // A newer pick is on the screen, and has its own answer coming.
          if (pick !== picks.current) return
          show(saved.current)
          if (!result?.ok) {
            toast.error('Your colours were not saved. Check your connection and try again.')
          }
        })
    },
    [accents, save, userId],
  )
  return useMemo(() => ({ accents, choose }), [accents, choose])
}

export const useMoneyColours = () => {
  const colours = useContext(MoneyColoursContext)
  if (!colours) throw new Error('useMoneyColours needs MoneyColours around it')
  return colours
}
