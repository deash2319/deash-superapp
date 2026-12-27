import { describe, expect, it } from 'vitest'
import { CREATED, ME, PARTNER, testCard } from './money-card.fixture'
import { createMemoryCardRepository } from './money-card.memory-repository'
import { getCards } from './money-get-cards.use-case'

describe('getCards', () => {
  it("reads both people's cards, yours first, without a removed card's lists or ticks", async () => {
    const cards = createMemoryCardRepository({
      cards: [
        testCard({ id: 'theirs', ownerId: PARTNER, name: 'Alpha' }),
        testCard({ id: 'mine', name: 'Zed' }),
        testCard({ id: 'gone' }),
      ],
      rules: [
        {
          id: 'r2',
          cardId: 'mine',
          list: 'earns',
          from: 5812,
          to: 5812,
          note: null,
          createdAt: CREATED,
        },
        {
          id: 'r1',
          cardId: 'mine',
          list: 'earns',
          from: 4111,
          to: 4111,
          note: null,
          createdAt: CREATED,
        },
        {
          id: 'r3',
          cardId: 'gone',
          list: 'earns',
          from: 5812,
          to: 5812,
          note: null,
          createdAt: CREATED,
        },
      ],
      checks: [
        {
          id: 'c1',
          cardId: 'theirs',
          kind: 'bill',
          period: '2027-03',
          doneBy: ME,
          doneAt: CREATED,
        },
        { id: 'c2', cardId: 'gone', kind: 'bill', period: '2027-03', doneBy: ME, doneAt: CREATED },
      ],
    })
    await cards.softDeleteCard('gone')
    const read = await getCards({ cards, viewerId: ME })()
    expect(read.cards.map(({ id }) => id)).toEqual(['mine', 'theirs'])
    expect(read.rules.map(({ id }) => id)).toEqual(['r1', 'r2'])
    expect(read.checks.map(({ id }) => id)).toEqual(['c1'])
  })
})
