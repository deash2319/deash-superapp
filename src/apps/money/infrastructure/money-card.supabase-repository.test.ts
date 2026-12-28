import { describe, expect, it } from 'vitest'
import { testCard } from '../application/money-card.fixture'
import { createSupabaseCardRepository } from './money-card.supabase-repository'
import { fakeDb, ME, NOW, PARTNER } from './money-test-rows.fixture'

const card = testCard({ ownerId: ME, createdAt: NOW })

describe('Supabase cards', () => {
  it('saves a new card, edits it in place and soft-deletes it', async () => {
    const { db, rows } = fakeDb()
    const repository = createSupabaseCardRepository(db)
    await repository.saveCard(card)
    await repository.saveCard({ ...card, name: 'Renamed', ownerId: PARTNER })
    expect(rows('money.cards')).toHaveLength(1)
    // An edit changes the editable columns only, never who holds the card.
    expect(rows('money.cards')[0]).toMatchObject({ name: 'Renamed', owner_id: ME, created_by: ME })
    expect(await repository.findCard(card.id)).toEqual({ ...card, name: 'Renamed' })
    expect(await repository.listCards()).toHaveLength(1)
    await repository.softDeleteCard(card.id)
    expect(await repository.findCard(card.id)).toBeNull()
    expect(await repository.listCards()).toEqual([])
    expect(rows('money.cards')[0]).toMatchObject({ is_deleted: true, deleted_by: ME })
  })

  it('adds a card again rather than bringing a removed one back', async () => {
    const { db, rows } = fakeDb()
    const repository = createSupabaseCardRepository(db)
    await repository.saveCard(card)
    await repository.softDeleteCard(card.id)
    await expect(repository.saveCard(card)).rejects.toThrow('insert cards')
    expect(rows('money.cards')[0]).toMatchObject({ is_deleted: true })
  })

  it('adds, lists and soft-deletes MCC entries', async () => {
    const { db, rows } = fakeDb()
    const repository = createSupabaseCardRepository(db)
    const rule = {
      id: 'r1',
      cardId: card.id,
      list: 'earns' as const,
      from: 5811,
      to: 5814,
      note: null,
      createdAt: NOW,
    }
    await repository.addRules([rule, { ...rule, id: 'r2', from: 5411, to: 5411 }])
    expect(await repository.listRules()).toHaveLength(2)
    expect(await repository.findRule('r1')).toEqual(rule)
    await repository.softDeleteRule('r1')
    expect((await repository.listRules()).map(({ id }) => id)).toEqual(['r2'])
    expect(rows('money.card_mcc_rules')[0]).toMatchObject({ is_deleted: true, deleted_by: ME })
  })

  it('ticks a check, treats a second tick as done already, and undoes one', async () => {
    const { db, rows, failNext } = fakeDb()
    const repository = createSupabaseCardRepository(db)
    const check = {
      id: 'c1',
      cardId: card.id,
      kind: 'bill' as const,
      period: '2027-03',
      doneBy: ME,
      doneAt: NOW,
    }
    expect(await repository.addCheck(check)).toBe(true)
    failNext('insert', 'money.card_checks', { message: 'duplicate key', code: '23505' })
    expect(await repository.addCheck({ ...check, id: 'c2' })).toBe(false)
    expect(await repository.findCheckFor(card.id, 'bill', '2027-03')).toEqual(check)
    expect(await repository.findCheckFor(card.id, 'bill', '2027-04')).toBeNull()
    await repository.softDeleteCheck('c1')
    expect(await repository.findCheck('c1')).toBeNull()
    expect(await repository.listChecks()).toEqual([])
    expect(rows('money.card_checks')[0]).toMatchObject({ is_deleted: true, deleted_by: ME })
  })

  it('throws on any other database error', async () => {
    const { db, failNext } = fakeDb()
    const repository = createSupabaseCardRepository(db)
    failNext('insert', 'money.card_checks')
    await expect(
      repository.addCheck({
        id: 'c1',
        cardId: card.id,
        kind: 'fee',
        period: '2027',
        doneBy: ME,
        doneAt: NOW,
      }),
    ).rejects.toThrow('insert card_checks')
    failNext('select', 'money.cards')
    await expect(repository.listCards()).rejects.toThrow('list cards')
  })
})
