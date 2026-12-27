import { describe, expect, it } from 'vitest'
import { testDraft } from '../application/money-card.fixture'
import { fakeDb, ME } from '../infrastructure/money-test-rows.fixture'
import {
  createMockMoneyCardsContainer,
  createSupabaseMoneyCardsContainer,
  MOCK_CARD_IDS,
} from './money-cards.container'

const people = { me: { id: 'me', name: 'You' }, partner: { id: 'partner', name: 'Ash' } }
const today = new Date(2027, 2, 10)

describe('createMockMoneyCardsContainer', () => {
  it('runs on the sample cards: tick a check, add codes, edit your own card', async () => {
    const app = createMockMoneyCardsContainer(people, today)
    const before = await app.getCards()
    expect(before.cards).toHaveLength(2)
    expect(
      (await app.tickCardCheck({ cardId: MOCK_CARD_IDS.miles, kind: 'fee', period: '2027' })).ok,
    ).toBe(true)
    expect(
      (
        await app.addMccRules({
          cardId: MOCK_CARD_IDS.cashback,
          list: 'excluded',
          ranges: [{ from: 6300, to: 6300 }],
          note: null,
        })
      ).ok,
    ).toBe(true)
    // The miles card is the other person's: it can be ticked off but not changed.
    expect(await app.deleteCard(MOCK_CARD_IDS.miles)).toEqual({ ok: false, error: 'not-yours' })
    const after = await app.getCards()
    expect(after.checks).toHaveLength(1)
    expect(after.rules.length).toBe(before.rules.length + 1)
  })

  it('starts with no cards when asked', async () => {
    expect((await createMockMoneyCardsContainer(people, today, 'empty').getCards()).cards).toEqual(
      [],
    )
  })
})

describe('createSupabaseMoneyCardsContainer', () => {
  it('saves to the database as the person signed in', async () => {
    const { db, rows } = fakeDb()
    const app = createSupabaseMoneyCardsContainer(db)
    const saved = await app.saveCard(testDraft())
    expect(saved.ok).toBe(true)
    expect(rows('money.cards')[0]).toMatchObject({ owner_id: ME, created_by: ME })
    expect((await app.getCards()).cards).toHaveLength(1)
  })
})
