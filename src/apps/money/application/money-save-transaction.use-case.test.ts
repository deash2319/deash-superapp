import { describe, expect, it } from 'vitest'
import type { MoneyCategory } from '../domain/money-category.entity'
import { createMemoryCategoryRepository } from './money-category.memory-repository'
import { createMemoryMerchantRuleRepository } from './money-merchant-rule.memory-repository'
import { saveTransaction, type TransactionDraft } from './money-save-transaction.use-case'
import { createMemoryTransactionRepository } from './money-transaction.memory-repository'

const people = { me: { id: 'me', name: 'Deon' }, partner: { id: 'partner', name: 'Ash' } }
const category = (id: string, ownerId: string | null): MoneyCategory => ({
  id,
  ownerId,
  name: id,
  monthlyBudgetCents: null,
  position: 0,
  split: null,
})

const setup = () => {
  const transactions = createMemoryTransactionRepository('me')
  let next = 0
  const run = saveTransaction({
    people,
    transactions,
    categories: createMemoryCategoryRepository('me', [
      category('transport', 'me'),
      category('groceries', null),
      category('ash-only', 'partner'),
    ]),
    rules: createMemoryMerchantRuleRepository('me', [
      { id: 'r1', ownerId: 'me', match: 'grab', categoryId: 'transport' },
    ]),
    newId: () => `t${(next += 1)}`,
    now: () => new Date(2026, 11, 12),
  })
  return { transactions, run }
}

const draft = (overrides: Partial<TransactionDraft> = {}): TransactionDraft => ({
  id: null,
  spentOn: '2026-12-10',
  description: 'GRAB 1234',
  amountCents: 1420,
  kind: 'spend',
  categoryId: null,
  note: null,
  ...overrides,
})

describe('saveTransaction', () => {
  it('adds a charge to Mine and lets a merchant rule pick the category', async () => {
    const { transactions, run } = setup()
    const result = await run(draft())
    expect(result.ok && result.value).toMatchObject({
      id: 't1',
      ownerId: 'me',
      categoryId: 'transport',
      source: 'app',
    })
    expect(await transactions.listOwn()).toHaveLength(1)
  })

  it('edits a charge in place without re-running the rules', async () => {
    const { transactions, run } = setup()
    await run(draft({ description: 'Kopi' }))
    await run(draft({ id: 't1', description: 'GRAB again', amountCents: 500 }))
    const [saved] = await transactions.listOwn()
    expect(saved).toMatchObject({
      id: 't1',
      description: 'GRAB again',
      amountCents: 500,
      categoryId: null,
    })
  })

  it('only allows your own categories', async () => {
    const { run } = setup()
    expect(await run(draft({ categoryId: 'groceries' }))).toEqual({
      ok: false,
      error: 'invalid-input',
    })
    expect(await run(draft({ categoryId: 'ash-only' }))).toEqual({
      ok: false,
      error: 'invalid-input',
    })
  })

  it('refuses bad amounts, dates and empty descriptions', async () => {
    const { run } = setup()
    for (const bad of [
      draft({ amountCents: 0 }),
      draft({ amountCents: 12.5 }),
      draft({ spentOn: '2026-02-30' }),
      draft({ description: '   ' }),
    ]) {
      expect(await run(bad)).toEqual({ ok: false, error: 'invalid-input' })
    }
  })

  it('says when the charge to edit is gone', async () => {
    expect(await setup().run(draft({ id: 'nope' }))).toEqual({ ok: false, error: 'not-found' })
  })
})
