/**
 * Made-up sample cards for the Cards tab while Money runs in the browser (ADR-0007) and for
 * tests. They are not anyone's real cards: the repository is public.
 */
import type { CardSeed } from '../application/money-card.memory-repository'
import type { MoneyPeople } from '../application/money.ports'
import type { MoneyCard } from '../domain/money-card.entity'
import type { MccRule } from '../domain/money-mcc.entity'

export const MOCK_CARD_IDS = { cashback: 'mock-card-cashback', miles: 'mock-card-miles' } as const

/**
 * One card for each of you, with checks that fall due near `today`: the cashback card's bill
 * check is a few days ago, the miles card's annual fee check is next week.
 */
export const createCardMocks = (people: MoneyPeople, today: Date): Required<CardSeed> => {
  const year = today.getFullYear()
  const month = today.getMonth() + 1
  const createdAt = new Date(year - 1, 0, 15)
  const soon = new Date(year, today.getMonth(), today.getDate() + 7)
  const cashback: MoneyCard = {
    id: MOCK_CARD_IDS.cashback,
    ownerId: people.me.id,
    name: 'Everyday Cashback',
    issuer: 'Sample Bank',
    lastFour: '4242',
    rewardType: 'cashback',
    expiry: { month, year: year + 2 },
    feeCheck: { month: 3, day: 1 },
    billCheckDay: Math.max(1, today.getDate() - 3),
    terms: {
      url: 'https://example.com/everyday-cashback-terms',
      notes: '5% on dining and groceries, capped each month. Sample card.',
      checkedOn: null,
    },
    notes: null,
    createdAt,
  }
  const miles: MoneyCard = {
    id: MOCK_CARD_IDS.miles,
    ownerId: people.partner?.id ?? people.me.id,
    name: 'Travel Miles',
    issuer: 'Example Bank',
    lastFour: null,
    rewardType: 'miles',
    expiry: { month: 11, year: year + 3 },
    feeCheck: { month: soon.getMonth() + 1, day: soon.getDate() },
    billCheckDay: 20,
    terms: { url: null, notes: null, checkedOn: null },
    notes: 'Sample card.',
    createdAt,
  }
  const rule = (
    id: string,
    cardId: string,
    list: MccRule['list'],
    from: number,
    to = from,
    note: string | null = null,
  ): MccRule => ({ id, cardId, list, from, to, note, createdAt })
  return {
    cards: [cashback, miles],
    rules: [
      rule('mock-mcc-1', cashback.id, 'earns', 5811, 5814, 'Dining'),
      rule('mock-mcc-2', cashback.id, 'earns', 5411, 5411, 'Supermarkets'),
      rule('mock-mcc-3', cashback.id, 'excluded', 9399, 9399, 'Government'),
      rule('mock-mcc-4', miles.id, 'earns', 4511, 4511, 'Airlines'),
      rule('mock-mcc-5', miles.id, 'excluded', 6300, 6300, 'Insurance'),
      rule('mock-mcc-6', miles.id, 'excluded', 5411, 5411),
    ],
    checks: [],
  }
}
