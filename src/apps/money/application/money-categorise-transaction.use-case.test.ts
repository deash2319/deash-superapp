import { describe, expect, it } from 'vitest'
import type { MoneyTransaction } from '../domain/money-transaction.entity'
import { categoriseTransaction } from './money-categorise-transaction.use-case'
import { createMemoryCategoryRepository } from './money-category.memory-repository'
import { createMemoryMerchantRuleRepository } from './money-merchant-rule.memory-repository'
import { createMemoryTransactionRepository } from './money-transaction.memory-repository'

const people = { me: { id: 'me', name: 'Deon' }, partner: null }
const charge = (id: string, description: string): MoneyTransaction => ({
  id,
  ownerId: 'me',
  spentOn: '2026-12-01',
  description,
  amountCents: 3855,
  kind: 'spend',
  categoryId: null,
  note: null,
  source: 'statement',
  sourceRef: id,
  createdAt: new Date(2026, 11, 1),
})

const setup = () => {
  const transactions = createMemoryTransactionRepository('me', [
    charge('a', 'FAIRPRICE FINEST BT TIMAH'),
    charge('b', 'FAIRPRICE FINEST NOVENA'),
    charge('c', 'KOPITIAM'),
  ])
  const rules = createMemoryMerchantRuleRepository('me')
  const run = categoriseTransaction({
    people,
    transactions,
    rules,
    categories: createMemoryCategoryRepository('me', [
      {
        id: 'food',
        ownerId: 'me',
        name: 'Food',
        monthlyBudgetCents: null,
        position: 0,
        split: null,
      },
    ]),
    newId: () => 'rule-1',
  })
  return { transactions, rules, run }
}

describe('categoriseTransaction', () => {
  it('files one charge', async () => {
    const { transactions, rules, run } = setup()
    expect(await run({ transactionId: 'a', categoryId: 'food', remember: false })).toEqual({
      ok: true,
      value: { alsoMoved: 0 },
    })
    expect((await transactions.findById('a'))?.categoryId).toBe('food')
    expect((await transactions.findById('b'))?.categoryId).toBeNull()
    expect(await rules.listOwn()).toEqual([])
  })

  it('remembers the merchant and files the other loose charges from it', async () => {
    const { transactions, rules, run } = setup()
    expect(await run({ transactionId: 'a', categoryId: 'food', remember: true })).toEqual({
      ok: true,
      value: { alsoMoved: 1 },
    })
    expect((await transactions.findById('b'))?.categoryId).toBe('food')
    expect((await transactions.findById('c'))?.categoryId).toBeNull()
    expect(await rules.listOwn()).toEqual([
      { id: 'rule-1', ownerId: 'me', match: 'fairprice finest', categoryId: 'food' },
    ])
  })

  it('refuses a missing charge or someone else’s category', async () => {
    const { run } = setup()
    expect(await run({ transactionId: 'x', categoryId: 'food', remember: false })).toEqual({
      ok: false,
      error: 'not-found',
    })
    expect(await run({ transactionId: 'a', categoryId: 'theirs', remember: false })).toEqual({
      ok: false,
      error: 'invalid-input',
    })
  })
})
