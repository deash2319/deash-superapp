import { describe, expect, it } from 'vitest'
import { CREATED, ME, PARTNER, testCard, testDraft } from './money-card.fixture'
import { createMemoryCardRepository } from './money-card.memory-repository'
import { saveCard } from './money-save-card.use-case'

const setUp = (viewerId = ME) => {
  const cards = createMemoryCardRepository({
    cards: [testCard(), testCard({ id: 'card-2', ownerId: PARTNER, name: 'Theirs' })],
  })
  const save = saveCard({ cards, viewerId, newId: () => 'new-card', now: () => CREATED })
  return { cards, save }
}

describe('saveCard', () => {
  it('adds a card for the person signed in', async () => {
    const { cards, save } = setUp()
    const result = await save(testDraft({ name: '  Travel   Miles ', issuer: ' Bank ' }))
    expect(result).toEqual({
      ok: true,
      value: {
        id: 'new-card',
        ownerId: ME,
        createdAt: CREATED,
        name: 'Travel Miles',
        issuer: 'Bank',
        lastFour: '4242',
        rewardType: 'cashback',
        expiry: { month: 3, year: 2028 },
        feeCheck: { month: 2, day: 29 },
        billCheckDay: 31,
        terms: { url: 'https://bank.example/terms', notes: 'Capped.', checkedOn: '2026-12-01' },
        notes: null,
      },
    })
    expect(await cards.findCard('new-card')).toMatchObject({ ownerId: ME })
  })

  it('keeps a card with nothing but its name', async () => {
    const { save } = setUp()
    const result = await save(
      testDraft({
        issuer: null,
        lastFour: null,
        expiryMonth: null,
        expiryYear: null,
        feeCheckMonth: null,
        feeCheckDay: null,
        billCheckDay: null,
        termsUrl: null,
        termsNotes: '  ',
        termsCheckedOn: null,
      }),
    )
    expect(result.ok && result.value).toMatchObject({
      expiry: null,
      feeCheck: null,
      billCheckDay: null,
      terms: { url: null, notes: null, checkedOn: null },
    })
  })

  it('changes your own card and keeps who holds it and when it was added', async () => {
    const { cards, save } = setUp()
    const result = await save(testDraft({ id: 'card-1', name: 'Renamed', billCheckDay: 1 }))
    expect(result.ok).toBe(true)
    expect(await cards.findCard('card-1')).toMatchObject({
      name: 'Renamed',
      billCheckDay: 1,
      ownerId: ME,
      createdAt: CREATED,
    })
  })

  it("will not change the other person's card", async () => {
    const { cards, save } = setUp()
    expect(await save(testDraft({ id: 'card-2', name: 'Mine now' }))).toEqual({
      ok: false,
      error: 'not-yours',
    })
    expect(await cards.findCard('card-2')).toMatchObject({ name: 'Theirs' })
  })

  it('says when the card is gone', async () => {
    const { save } = setUp()
    expect(await save(testDraft({ id: 'nope' }))).toEqual({ ok: false, error: 'not-found' })
  })

  it.each([
    ['no name', { name: '   ' }],
    ['a long name', { name: 'x'.repeat(41) }],
    ['an empty bank', { issuer: ' ' }],
    ['five digits', { lastFour: '42424' }],
    ['a reward type that is not one', { rewardType: 'gold' as never }],
    ['an expiry month alone', { expiryYear: null }],
    ['an expiry year alone', { expiryMonth: null }],
    ['month 13', { expiryMonth: 13 }],
    ['a two-digit year', { expiryYear: 28 }],
    ['a fee month alone', { feeCheckDay: null }],
    ['30 February', { feeCheckDay: 30 }],
    ['31 April', { feeCheckMonth: 4, feeCheckDay: 31 }],
    ['bill day 0', { billCheckDay: 0 }],
    ['bill day 32', { billCheckDay: 32 }],
    ['bill day 1.5', { billCheckDay: 1.5 }],
    ['a plain http link', { termsUrl: 'http://bank.example' }],
    ['a script link', { termsUrl: 'javascript:alert(1)' }],
    ['very long notes', { notes: 'x'.repeat(501) }],
    ['very long terms notes', { termsNotes: 'x'.repeat(2001) }],
    ['a date that is not one', { termsCheckedOn: '2026-02-30' }],
    ['a card number in the notes', { notes: 'Card 4242 4242 4242 4242' }],
    ['a card number in the name', { name: '4242424242424242' }],
    ['a card number in the terms', { termsNotes: 'Use 4242-4242-4242-4242' }],
  ])('refuses %s', async (_, changes) => {
    const { save } = setUp()
    expect(await save(testDraft(changes))).toEqual({ ok: false, error: 'invalid-input' })
  })
})
