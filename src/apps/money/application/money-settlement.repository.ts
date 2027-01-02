import type { Settlement } from '../domain/money-shared-expense.entity'

/** What the screen showed when a payment was typed. If it is no longer so, nothing is saved. */
export type BalanceSeen = {
  /** Plus: the other person owes you. Minus: you owe them. */
  balanceCents: number
  /** Every bill that was open, when the payment settles them all; empty for a part payment. */
  settles: readonly string[]
}

/** Where paying each other back is recorded. */
export type SettlementRepository = {
  list: () => Promise<Settlement[]>
  /** All of it or nothing: the payment, and every bill it settles. */
  settleUp: (settlement: Settlement, seen: BalanceSeen) => Promise<'saved' | 'changed-meanwhile'>
  /** Takes a payment back, and opens the bills it settled. */
  undo: (id: string) => Promise<'saved' | 'not-found'>
}
