/** Test-only: a card and a draft to build from, held by `ME` unless told otherwise. */
import type { MoneyCard } from '../domain/money-card.entity'
import type { CardDraft } from './money-save-card.use-case'

export const ME = 'me'
export const PARTNER = 'partner'
export const CREATED = new Date(2026, 11, 1, 9)

export const testCard = (changes: Partial<MoneyCard> = {}): MoneyCard => ({
  id: 'card-1',
  ownerId: ME,
  name: 'Everyday',
  issuer: 'Sample Bank',
  lastFour: '4242',
  rewardType: 'cashback',
  expiry: { month: 3, year: 2028 },
  feeCheck: { month: 2, day: 29 },
  billCheckDay: 31,
  terms: { url: 'https://bank.example/terms', notes: 'Capped.', checkedOn: '2026-12-01' },
  notes: null,
  createdAt: CREATED,
  ...changes,
})

export const testDraft = (changes: Partial<CardDraft> = {}): CardDraft => ({
  id: null,
  name: 'Everyday',
  issuer: 'Sample Bank',
  lastFour: '4242',
  rewardType: 'cashback',
  expiryMonth: 3,
  expiryYear: 2028,
  feeCheckMonth: 2,
  feeCheckDay: 29,
  billCheckDay: 31,
  termsUrl: 'https://bank.example/terms',
  termsNotes: 'Capped.',
  termsCheckedOn: '2026-12-01',
  notes: null,
  ...changes,
})
