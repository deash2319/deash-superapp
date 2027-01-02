import { describe, expect, it } from 'vitest'
import type { MoneyCategory } from '../domain/money-category.entity'
import { testCategory } from '../domain/money-category.fixture'
import { createSupabaseCategoryRepository } from './money-category.supabase-repository'
import { fakeDb, HOUSEHOLD, live, ME, transactionDbRow } from './money-test-rows.fixture'

const categoryDbRow = (id: string, extra: Record<string, unknown> = {}) => ({
  ...live,
  id,
  owner_id: null,
  name: id,
  icon: null,
  parent_id: null,
  monthly_budget_cents: null,
  position: 0,
  split_person_id: null,
  split_percent: null,
  ...extra,
})

describe('Supabase categories', () => {
  it('lists the live categories the database lets you see', async () => {
    const { db } = fakeDb({
      'money.categories': [categoryDbRow('food'), categoryDbRow('old', { is_deleted: true })],
    })
    const rows = await createSupabaseCategoryRepository(db).listVisible()
    expect(rows.map((row) => row.id)).toEqual(['food'])
  })

  it('says whether starters were ever made, counting deleted ones', async () => {
    const empty = fakeDb()
    expect(await createSupabaseCategoryRepository(empty.db).everMade()).toEqual({
      mine: false,
      us: false,
    })
    const both = fakeDb({
      'money.categories': [
        categoryDbRow('mine', { owner_id: ME, is_deleted: true }),
        categoryDbRow('us', { household_id: HOUSEHOLD }),
      ],
    })
    expect(await createSupabaseCategoryRepository(both.db).everMade()).toEqual({
      mine: true,
      us: true,
    })
  })

  it('adds with its owner, and never changes the owner on edit', async () => {
    const { db, rows } = fakeDb()
    const repository = createSupabaseCategoryRepository(db)
    const category = {
      id: 'c1',
      ownerId: ME,
      name: 'Food',
      icon: null,
      parentId: null,
      monthlyBudgetCents: null,
      position: 0,
      split: null,
    }
    await repository.save(category)
    await repository.save({ ...category, ownerId: null, name: 'Eating out' })
    expect(rows('money.categories')).toEqual([
      expect.objectContaining({ id: 'c1', owner_id: ME, name: 'Eating out' }),
    ])
  })

  it('saves and changes the usual split of a shared category', async () => {
    const { db } = fakeDb()
    const repository = createSupabaseCategoryRepository(db)
    const home: MoneyCategory = {
      id: 'c1',
      ownerId: null,
      name: 'Home',
      icon: null,
      parentId: null,
      monthlyBudgetCents: null,
      position: 0,
      split: { personId: ME, percent: 65 },
    }
    await repository.save(home)
    expect(await repository.listVisible()).toEqual([home])
    await repository.save({ ...home, split: null })
    expect(await repository.listVisible()).toEqual([{ ...home, split: null }])
  })

  it('finds a deleted one, to tell where its bills went', async () => {
    const { db } = fakeDb({
      'money.categories': [
        categoryDbRow('ramen', { parent_id: 'food', is_deleted: true }),
        categoryDbRow('food'),
      ],
    })
    const repository = createSupabaseCategoryRepository(db)
    expect(await repository.findDeleted('ramen')).toMatchObject({ id: 'ramen', parentId: 'food' })
    expect(await repository.findDeleted('food')).toBeNull()
  })

  it('adds many at once', async () => {
    const { db, rows } = fakeDb()
    const food = testCategory({ id: 'food' })
    const ramen = testCategory({ id: 'ramen', parentId: 'food', icon: '🍜' })
    await createSupabaseCategoryRepository(db).add([food, ramen])
    expect(rows('money.categories')).toMatchObject([
      { id: 'food', parent_id: null, created_by: ME, household_id: HOUSEHOLD },
      { id: 'ramen', parent_id: 'food', icon: '🍜' },
    ])
  })

  it('on delete, clears it from rows that used it and stops its merchant rules', async () => {
    const { db, rows } = fakeDb({
      'money.categories': [categoryDbRow('food')],
      'money.transactions': [transactionDbRow('t1', { category_id: 'food' })],
      'money.shared_expenses': [{ ...live, id: 'e1', category_id: 'food' }],
      'money.merchant_rules': [{ ...live, id: 'r1', category_id: 'food' }],
    })
    await createSupabaseCategoryRepository(db).softDelete('food')
    expect(rows('money.transactions')[0]?.category_id).toBeNull()
    expect(rows('money.shared_expenses')[0]?.category_id).toBeNull()
    expect(rows('money.merchant_rules')[0]).toMatchObject({ is_deleted: true, category_id: 'food' })
    expect(rows('money.categories')[0]).toMatchObject({ is_deleted: true, deleted_by: ME })
  })
})
