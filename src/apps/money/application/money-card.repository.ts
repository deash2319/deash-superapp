import type { CardCheck, CardCheckKind } from '../domain/money-card-check.entity'
import type { MoneyCard } from '../domain/money-card.entity'
import type { MccRule } from '../domain/money-mcc.entity'

/**
 * Where the Cards tab keeps cards, their MCC lists and the checks ticked off. Both people in
 * the household read all of it; the database lets only a card's holder change the card and its
 * lists (`supabase/migrations/20261228100000_money_add_cards.sql`).
 */
export type CardRepository = {
  listCards: () => Promise<MoneyCard[]>
  findCard: (id: string) => Promise<MoneyCard | null>
  saveCard: (card: MoneyCard) => Promise<void>
  softDeleteCard: (id: string) => Promise<void>
  listRules: () => Promise<MccRule[]>
  findRule: (id: string) => Promise<MccRule | null>
  addRules: (rules: readonly MccRule[]) => Promise<void>
  softDeleteRule: (id: string) => Promise<void>
  listChecks: () => Promise<CardCheck[]>
  findCheck: (id: string) => Promise<CardCheck | null>
  /** The live tick for a check, if someone made it. */
  findCheckFor: (cardId: string, kind: CardCheckKind, period: string) => Promise<CardCheck | null>
  /**
   * Ticks a check off. False when it was already ticked (a second tap, or the other person at
   * the same moment), which is not an error: it is done either way.
   */
  addCheck: (check: CardCheck) => Promise<boolean>
  softDeleteCheck: (id: string) => Promise<void>
}
