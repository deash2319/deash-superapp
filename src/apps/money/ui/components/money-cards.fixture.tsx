/** Test-only: renders a Cards component inside Money's sample stores, on a fixed day. */
import { render } from '@testing-library/react'
import type { ReactNode } from 'react'
import { MoneyCardsStore } from './money-cards-store.component'
import { MoneyStore } from './money-store.component'

/** 10 March 2027, when both sample cards have checks open and coming up. */
export const CARDS_TODAY = new Date(2027, 2, 10, 12)

export const renderInCards = (
  ui: ReactNode,
  actions?: Parameters<typeof MoneyCardsStore>[0]['actions'],
) =>
  render(
    <MoneyStore start="sample" today={CARDS_TODAY}>
      <MoneyCardsStore actions={actions}>{ui}</MoneyCardsStore>
    </MoneyStore>,
  )
