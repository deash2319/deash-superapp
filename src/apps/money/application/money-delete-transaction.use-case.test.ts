import { expect, it } from 'vitest'
import type { MoneyTransaction } from '../domain/money-transaction.entity'
import { deleteTransaction } from './money-delete-transaction.use-case'
import { createMemoryTransactionRepository } from './money-transaction.memory-repository'

const charge = (id: string, ownerId: string): MoneyTransaction => ({
  id,
  ownerId,
  spentOn: '2026-12-01',
  description: 'GRAB',
  amountCents: 100,
  kind: 'spend',
  categoryId: null,
  note: null,
  source: 'statement',
  sourceRef: `ref-${id}`,
  createdAt: new Date(2026, 11, 1),
})

it('hides the charge but keeps its statement line known, so a re-import skips it', async () => {
  const transactions = createMemoryTransactionRepository('me', [charge('a', 'me')])
  expect(await deleteTransaction({ transactions })('a')).toEqual({ ok: true, value: null })
  expect(await transactions.listOwn()).toEqual([])
  expect([...(await transactions.importedRefs())]).toEqual(['ref-a'])
})

it('cannot delete a charge that is not yours or not there', async () => {
  const transactions = createMemoryTransactionRepository('me', [charge('b', 'partner')])
  expect(await deleteTransaction({ transactions })('b')).toEqual({ ok: false, error: 'not-found' })
  expect(await deleteTransaction({ transactions })('zzz')).toEqual({
    ok: false,
    error: 'not-found',
  })
})
