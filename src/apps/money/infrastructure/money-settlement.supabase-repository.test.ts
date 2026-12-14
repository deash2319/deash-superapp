import { describe, expect, it } from 'vitest'
import { createSupabaseSettlementRepository } from './money-settlement.supabase-repository'
import { fakeDb, ME, NOW, PARTNER } from './money-test-rows.fixture'

const settlement = {
  id: 's1',
  fromId: ME,
  toId: PARTNER,
  amountCents: 1500,
  settledOn: '2026-12-03',
  note: null,
  createdAt: NOW,
}

describe('Supabase settlements', () => {
  it('saves, lists and soft-deletes', async () => {
    const { db, rows } = fakeDb()
    const repository = createSupabaseSettlementRepository(db)
    await repository.save(settlement)
    await repository.save({ ...settlement, note: 'PayNow' })
    expect(await repository.list()).toEqual([{ ...settlement, note: 'PayNow' }])
    await repository.softDelete('s1')
    expect(await repository.list()).toEqual([])
    expect(rows('money.settlements')).toHaveLength(1)
  })
})
