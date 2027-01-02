'use client'

import type { ReactNode } from 'react'
import type { AccentPart } from '../../domain/money-accent.entity'
import {
  MoneyColoursContext,
  useMoneyColoursState,
  type SaveAccents,
} from '../hooks/use-money-colours.hook'

type MoneyColoursProps = { part: AccentPart; save: SaveAccents; children: ReactNode }

/**
 * Gives Money the colours of the part on screen. `money.theme.css` reads them off the empty mark,
 * which is in the page from the server on, so the old colour never shows first.
 */
export const MoneyColours = ({ part, save, children }: MoneyColoursProps) => {
  const colours = useMoneyColoursState(save)
  return (
    <MoneyColoursContext.Provider value={colours}>
      <span hidden data-money-part={part} data-money-colour={colours.accents[part]} />
      {children}
    </MoneyColoursContext.Provider>
  )
}
