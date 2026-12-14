import { describe, expect, it } from 'vitest'
import { createSupabaseTransactionRepository } from './money-transaction.supabase-repository'
import { fakeDb, ME, NOW, PARTNER, transactionDbRow } from './money-test-rows.fixture'

const TABLE = 'money.transactions'

describe('Supabase transactions', () => {
  it('lists only your own live rows, even if the partner’s ever came back', async () => {
    const { db } = fakeDb({
      [TABLE]: [
        transactionDbRow('t1'),
        transactionDbRow('t2', { is_deleted: true }),
        transactionDbRow('t3', { owner_id: PARTNER }),
      ],
    })
    const rows = await createSupabaseTransactionRepository(db).listOwn()
    expect(rows.map((row) => row.id)).toEqual(['t1'])
  })

  it('reads past the first 1,000 rows', async () => {
    const seed = Array.from({ length: 2345 }, (_, index) =>
      transactionDbRow(`t${String(index).padStart(5, '0')}`),
    )
    const { db } = fakeDb({ [TABLE]: seed })
    expect(await createSupabaseTransactionRepository(db).listOwn()).toHaveLength(2345)
  })

  it('finds one of your rows, and not a deleted or partner one', async () => {
    const { db } = fakeDb({
      [TABLE]: [
        transactionDbRow('t1'),
        transactionDbRow('t2', { is_deleted: true }),
        transactionDbRow('t3', { owner_id: PARTNER }),
      ],
    })
    const repository = createSupabaseTransactionRepository(db)
    expect((await repository.findById('t1'))?.description).toBe('Kopi')
    expect(await repository.findById('t2')).toBeNull()
    expect(await repository.findById('t3')).toBeNull()
  })

  it('adds a new row, then edits it in place', async () => {
    const { db, rows } = fakeDb()
    const repository = createSupabaseTransactionRepository(db)
    const transaction = {
      id: 't1',
      ownerId: ME,
      spentOn: '2026-12-10',
      description: 'Lunch',
      amountCents: 1200,
      kind: 'spend' as const,
      categoryId: null,
      note: null,
      source: 'app' as const,
      sourceRef: null,
      createdAt: NOW,
    }
    await repository.save(transaction)
    await repository.save({ ...transaction, amountCents: 1500 })
    expect(rows(TABLE)).toHaveLength(1)
    expect(rows(TABLE)[0]).toMatchObject({ amount_cents: 1500, created_by: ME, owner_id: ME })
  })

  it('soft-deletes, keeping the row', async () => {
    const { db, rows } = fakeDb({ [TABLE]: [transactionDbRow('t1')] })
    await createSupabaseTransactionRepository(db).softDelete('t1')
    expect(rows(TABLE)[0]).toMatchObject({ is_deleted: true, deleted_by: ME })
  })

  it('remembers imported statement lines, deleted ones too', async () => {
    const { db } = fakeDb({
      [TABLE]: [
        transactionDbRow('t1', { source: 'statement', source_ref: 'line-a' }),
        transactionDbRow('t2', { source: 'statement', source_ref: 'line-b', is_deleted: true }),
        transactionDbRow('t3'),
      ],
    })
    expect(await createSupabaseTransactionRepository(db).importedRefs()).toEqual(
      new Set(['line-a', 'line-b']),
    )
  })

  it('throws when the database fails', async () => {
    const { db, failNext } = fakeDb()
    failNext('select', TABLE)
    await expect(createSupabaseTransactionRepository(db).listOwn()).rejects.toThrow(
      'list transactions',
    )
  })
})
