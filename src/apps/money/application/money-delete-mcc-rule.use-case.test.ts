import { describe, expect, it } from 'vitest'
import { CREATED, ME, PARTNER, testCard } from './money-card.fixture'
import { createMemoryCardRepository } from './money-card.memory-repository'
import { deleteMccRule } from './money-delete-mcc-rule.use-case'

const rule = (id: string, cardId: string) => ({
  id,
  cardId,
  list: 'earns' as const,
  from: 5812,
  to: 5812,
  note: null,
  createdAt: CREATED,
})

describe('deleteMccRule', () => {
  const setUp = () => {
    const cards = createMemoryCardRepository({
      cards: [testCard(), testCard({ id: 'card-2', ownerId: PARTNER })],
      rules: [rule('mine', 'card-1'), rule('theirs', 'card-2'), rule('orphan', 'gone')],
    })
    return { cards, remove: deleteMccRule({ cards, viewerId: ME }) }
  }

  it("takes a code off your own card's list", async () => {
    const { cards, remove } = setUp()
    expect(await remove('mine')).toEqual({ ok: true, value: null })
    expect(await cards.findRule('mine')).toBeNull()
  })

  it("leaves the other person's lists alone", async () => {
    const { cards, remove } = setUp()
    expect(await remove('theirs')).toEqual({ ok: false, error: 'not-yours' })
    expect(await cards.findRule('theirs')).not.toBeNull()
  })

  it('says when the entry or its card is gone', async () => {
    const { remove } = setUp()
    expect(await remove('nope')).toEqual({ ok: false, error: 'not-found' })
    expect(await remove('orphan')).toEqual({ ok: false, error: 'not-found' })
  })
})
