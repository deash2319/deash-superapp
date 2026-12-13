import { describe, expect, it } from 'vitest'
import { importStatement } from './money-import-statement.use-case'
import { createMemoryMerchantRuleRepository } from './money-merchant-rule.memory-repository'
import { createMemoryTransactionRepository } from './money-transaction.memory-repository'

const csv = [
  'Transaction Date,Description,Amount (SGD)',
  '01/12/2026,GRAB* 1234 SINGAPORE SG,14.20',
  '02/12/2026,NTUC FAIRPRICE,38.55',
  '05/12/2026,PAYMENT - THANK YOU,-500.00',
].join('\n')

const setup = () => {
  const transactions = createMemoryTransactionRepository('me')
  let next = 0
  const run = importStatement({
    people: { me: { id: 'me', name: 'Deon' }, partner: null },
    transactions,
    rules: createMemoryMerchantRuleRepository('me', [
      { id: 'r', ownerId: 'me', match: 'grab', categoryId: 'transport' },
    ]),
    newId: () => `t${(next += 1)}`,
    now: () => new Date(2026, 11, 12),
  })
  return { transactions, run }
}

describe('importStatement', () => {
  it('adds new lines, sorts what the rules know and leaves bill payments out', async () => {
    const { transactions, run } = setup()
    expect(await run(csv)).toEqual({
      ok: true,
      value: { added: 2, alreadyThere: 0, skippedPayments: 1, sorted: 1 },
    })
    const rows = await transactions.listOwn()
    expect(rows.map(({ categoryId, source }) => [categoryId, source])).toEqual([
      ['transport', 'statement'],
      [null, 'statement'],
    ])
  })

  it('adds nothing the second time, even after a line was deleted', async () => {
    const { transactions, run } = setup()
    await run(csv)
    await transactions.softDelete('t1')
    expect(await run(csv)).toEqual({
      ok: true,
      value: { added: 0, alreadyThere: 2, skippedPayments: 1, sorted: 0 },
    })
    expect(await transactions.listOwn()).toHaveLength(1)
  })

  it('passes on why a file could not be read', async () => {
    expect(await setup().run('just,some\nwords,here')).toEqual({
      ok: false,
      error: 'unreadable-statement',
    })
  })
})
