import type { CardCheck } from '../domain/money-card-check.entity'
import type { MoneyCard } from '../domain/money-card.entity'
import type { MccRule } from '../domain/money-mcc.entity'
import type { CardRepository } from './money-card.repository'
import { createMemoryRows } from './money-rows.memory-repository'

export type CardSeed = {
  cards?: readonly MoneyCard[]
  rules?: readonly MccRule[]
  checks?: readonly CardCheck[]
}

/**
 * Cards, MCC lists and checks in memory, for the sample data and tests. Both people see
 * everything, as in the database; the use cases check who may change what.
 */
export const createMemoryCardRepository = (seed: CardSeed = {}): CardRepository => {
  const cards = createMemoryRows(seed.cards)
  const rules = createMemoryRows(seed.rules)
  const checks = createMemoryRows(seed.checks)
  const findCheckFor: CardRepository['findCheckFor'] = async (cardId, kind, period) =>
    checks
      .visible()
      .find((check) => check.cardId === cardId && check.kind === kind && check.period === period) ??
    null
  return {
    listCards: async () => cards.visible(),
    findCard: async (id) => cards.find(id),
    saveCard: async (card) => cards.put(card),
    softDeleteCard: async (id) => cards.softDelete(id),
    listRules: async () => rules.visible(),
    findRule: async (id) => rules.find(id),
    addRules: async (added) => added.forEach((rule) => rules.put(rule)),
    softDeleteRule: async (id) => rules.softDelete(id),
    listChecks: async () => checks.visible(),
    findCheck: async (id) => checks.find(id),
    findCheckFor,
    addCheck: async (check) => {
      // Like the database's unique index: one live tick per check.
      if (await findCheckFor(check.cardId, check.kind, check.period)) return false
      checks.put(check)
      return true
    },
    softDeleteCheck: async (id) => checks.softDelete(id),
  }
}
