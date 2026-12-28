import { describe, expect, it } from 'vitest'
import { testCard } from '../application/money-card.fixture'
import {
  cardChanges,
  cardCheckRow,
  cardCheckRowSchema,
  cardRow,
  cardRowSchema,
  mccRuleRow,
  mccRuleRowSchema,
  toCard,
  toCardCheck,
  toMccRule,
} from './money-card.mappers'

const owner = { householdId: 'household-1', userId: 'me' }

describe('card mappers', () => {
  it('turns a card into a row and back unchanged', () => {
    const card = testCard()
    const row = cardRow(card, owner)
    expect(row).toMatchObject({
      household_id: 'household-1',
      owner_id: 'me',
      created_by: 'me',
      last_four: '4242',
      expiry_month: 3,
      expiry_year: 2028,
      fee_check_month: 2,
      fee_check_day: 29,
      bill_check_day: 31,
      terms_url: 'https://bank.example/terms',
      terms_checked_on: '2026-12-01',
    })
    expect(toCard(cardRowSchema.parse(row))).toEqual(card)
  })

  it('reads a card with nothing set', () => {
    const card = testCard({
      expiry: null,
      feeCheck: null,
      billCheckDay: null,
      issuer: null,
      lastFour: null,
    })
    expect(toCard(cardRowSchema.parse(cardRow(card, owner)))).toEqual(card)
    expect(cardChanges(card)).toMatchObject({
      expiry_month: null,
      expiry_year: null,
      fee_check_day: null,
    })
  })

  it('never lets an edit change who holds a card or when it was added', () => {
    expect(Object.keys(cardChanges(testCard()))).not.toEqual(
      expect.arrayContaining(['owner_id', 'household_id', 'created_by', 'created_at']),
    )
    for (const column of ['owner_id', 'household_id', 'created_by', 'created_at']) {
      expect(cardChanges(testCard())).not.toHaveProperty(column)
    }
  })

  it('refuses a row whose shape changed', () => {
    expect(() =>
      cardRowSchema.parse({ ...cardRow(testCard(), owner), reward_type: 'gold' }),
    ).toThrow()
    expect(() =>
      cardRowSchema.parse({ ...cardRow(testCard(), owner), expiry_month: '3' }),
    ).toThrow()
  })

  it('turns MCC entries and ticks into rows and back', () => {
    const rule = {
      id: 'r1',
      cardId: 'card-1',
      list: 'excluded' as const,
      from: 9399,
      to: 9399,
      note: 'Gov',
      createdAt: new Date('2026-12-01T01:00:00.000Z'),
    }
    const ruleRow = mccRuleRow(rule, owner)
    expect(ruleRow).toMatchObject({ mcc_from: 9399, mcc_to: 9399, created_by: 'me' })
    expect(toMccRule(mccRuleRowSchema.parse(ruleRow))).toEqual(rule)

    const check = {
      id: 'c1',
      cardId: 'card-1',
      kind: 'fee' as const,
      period: '2027',
      doneBy: 'partner',
      doneAt: new Date('2026-12-01T01:00:00.000Z'),
    }
    const checkRow = cardCheckRow(check, { householdId: 'household-1', userId: 'partner' })
    expect(checkRow).toMatchObject({ done_by: 'partner', created_by: 'partner', period: '2027' })
    expect(toCardCheck(cardCheckRowSchema.parse(checkRow))).toEqual(check)
  })
})
