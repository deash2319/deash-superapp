import { describe, expect, it } from 'vitest'
import { checksDueOn, openChecks, upcomingChecks } from '../domain/money-card-check.entity'
import { isTermsUrl } from '../domain/money-card.entity'
import { toDayKey } from '../domain/money-month.entity'
import { createCardMocks, MOCK_CARD_IDS } from './money-card.mocks'

const people = { me: { id: 'me', name: 'You' }, partner: { id: 'partner', name: 'Ash' } }

describe('sample cards', () => {
  it.each([
    new Date(2027, 0, 1),
    new Date(2027, 1, 28),
    new Date(2028, 1, 29),
    new Date(2026, 11, 27),
  ])('has one card each, with a check to do and one coming up, on %s', (today) => {
    const { cards, rules, checks } = createCardMocks(people, today)
    const day = toDayKey(today)
    expect(cards.map(({ id, ownerId }) => [id, ownerId])).toEqual([
      [MOCK_CARD_IDS.cashback, 'me'],
      [MOCK_CARD_IDS.miles, 'partner'],
    ])
    expect(openChecks(cards, checks, day).length).toBeGreaterThan(0)
    expect(upcomingChecks(cards, checks, day).some(({ kind }) => kind === 'fee')).toBe(true)
    expect(rules.every((rule) => cards.some((card) => card.id === rule.cardId))).toBe(true)
    expect(cards.every((card) => card.terms.url === null || isTermsUrl(card.terms.url))).toBe(true)
    expect(checksDueOn(cards, checks, day)).toBeDefined()
  })

  it('gives both cards to you when nobody else has joined', () => {
    const { cards } = createCardMocks({ me: people.me, partner: null }, new Date(2027, 0, 10))
    expect(cards.every(({ ownerId }) => ownerId === 'me')).toBe(true)
  })
})
