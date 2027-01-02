import { describe, expect, it, vi } from 'vitest'
import { createSupabaseSettlementRepository } from './money-settlement.supabase-repository'
import { fakeDb, HOUSEHOLD, live, ME, NOW, PARTNER } from './money-test-rows.fixture'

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
  it('lists what was paid back', async () => {
    const { db } = fakeDb({
      'money.settlements': [
        {
          ...live,
          id: 's1',
          from_id: ME,
          to_id: PARTNER,
          amount_cents: 1500,
          settled_on: '2026-12-03',
          note: null,
          created_at: NOW.toISOString(),
        },
        { ...live, id: 's0', is_deleted: true },
      ],
    })
    expect(await createSupabaseSettlementRepository(db).list()).toEqual([settlement])
  })

  it('sends what the screen showed along, from the side of whoever is paid', async () => {
    const { db, onCall } = fakeDb()
    const answer = vi.fn(() => 'changed-meanwhile')
    onCall('money.settle_up', answer)
    const seen = { balanceCents: -1500, settles: ['bill'] }
    const repository = createSupabaseSettlementRepository(db)
    expect(await repository.settleUp(settlement, seen)).toBe('changed-meanwhile')
    expect(answer).toHaveBeenCalledWith({
      p_id: 's1',
      p_household: HOUSEHOLD,
      p_from: ME,
      p_to: PARTNER,
      p_amount_cents: 1500,
      p_settled_on: '2026-12-03',
      p_note: null,
      p_balance: 1500,
      p_settles: ['bill'],
    })
  })

  it('undoes one, and throws when the database refuses', async () => {
    const { db, onCall } = fakeDb()
    onCall('money.undo_settlement', ({ p_id }) => (p_id === 's1' ? 'saved' : 'not-found'))
    const repository = createSupabaseSettlementRepository(db)
    expect(await repository.undo('s1')).toBe('saved')
    expect(await repository.undo('s2')).toBe('not-found')
    await expect(
      repository.settleUp(settlement, { balanceCents: -1500, settles: [] }),
    ).rejects.toThrow('settle up failed')
  })
})
