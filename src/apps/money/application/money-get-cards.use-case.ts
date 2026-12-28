import type { CardCheck } from '../domain/money-card-check.entity'
import { sortCards, type MoneyCard } from '../domain/money-card.entity'
import { sortMccRules, type MccRule } from '../domain/money-mcc.entity'
import type { CardRepository } from './money-card.repository'

/** Everything the Cards tab shows: both people's cards, their MCC lists and the ticks. */
export type MoneyCards = {
  cards: MoneyCard[]
  rules: MccRule[]
  checks: CardCheck[]
}

/**
 * Reads the household's cards with their lists and ticks, yours first. Lists and ticks of a
 * card that was removed are left out.
 */
export const getCards =
  ({ cards, viewerId }: { cards: CardRepository; viewerId: string }) =>
  async (): Promise<MoneyCards> => {
    const [allCards, rules, checks] = await Promise.all([
      cards.listCards(),
      cards.listRules(),
      cards.listChecks(),
    ])
    const live = new Set(allCards.map((card) => card.id))
    return {
      cards: sortCards(allCards, viewerId),
      rules: sortMccRules(rules.filter((rule) => live.has(rule.cardId))),
      checks: checks.filter((check) => live.has(check.cardId)),
    }
  }
