import { describe, expect, it } from 'vitest'
import { ME, PARTNER, testCard } from './money-card.fixture'
import { createMemoryCardRepository } from './money-card.memory-repository'
import { deleteCard } from './money-delete-card.use-case'

describe('deleteCard', () => {
  const setUp = () => {
    const cards = createMemoryCardRepository({
      cards: [testCard(), testCard({ id: 'card-2', ownerId: PARTNER })],
    })
    return { cards, remove: deleteCard({ cards, viewerId: ME }) }
  }

  it('removes your own card', async () => {
    const { cards, remove } = setUp()
    expect(await remove('card-1')).toEqual({ ok: true, value: null })
    expect(await cards.findCard('card-1')).toBeNull()
  })

  it("leaves the other person's card alone", async () => {
    const { cards, remove } = setUp()
    expect(await remove('card-2')).toEqual({ ok: false, error: 'not-yours' })
    expect(await cards.findCard('card-2')).not.toBeNull()
  })

  it('says when the card is already gone', async () => {
    const { remove } = setUp()
    await remove('card-1')
    expect(await remove('card-1')).toEqual({ ok: false, error: 'not-found' })
  })
})
