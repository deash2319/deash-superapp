import { describe, expect, it } from 'vitest'
import { createSupabasePotRepository } from './money-pot.supabase-repository'
import { fakeDb, ME, NOW, PARTNER } from './money-test-rows.fixture'

const pot = { id: 'p1', name: 'Japan', targetCents: 500000, targetOn: '2027-06-01', createdAt: NOW }

describe('Supabase pots', () => {
  it('saves, finds, lists and soft-deletes a pot', async () => {
    const { db, rows } = fakeDb()
    const repository = createSupabasePotRepository(db)
    await repository.savePot(pot)
    await repository.savePot({ ...pot, name: 'Japan trip' })
    expect(await repository.findPot('p1')).toEqual({ ...pot, name: 'Japan trip' })
    expect(await repository.listPots()).toHaveLength(1)
    await repository.softDeletePot('p1')
    expect(await repository.findPot('p1')).toBeNull()
    expect(await repository.listPots()).toEqual([])
    expect(rows('money.pots')[0]).toMatchObject({ is_deleted: true, deleted_by: ME })
  })

  it('saves, lists and soft-deletes money put in or taken out', async () => {
    const { db, rows } = fakeDb()
    const repository = createSupabasePotRepository(db)
    const contribution = {
      id: 'pc1',
      potId: 'p1',
      memberId: PARTNER,
      amountCents: 20000,
      addedOn: '2026-12-05',
      note: null,
      createdAt: NOW,
    }
    await repository.saveContribution(contribution)
    expect(await repository.listContributions()).toEqual([contribution])
    await repository.softDeleteContribution('pc1')
    expect(await repository.listContributions()).toEqual([])
    expect(rows('money.pot_contributions')[0]).toMatchObject({ is_deleted: true, deleted_by: ME })
  })
})
