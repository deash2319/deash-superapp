import { describe, expect, it } from 'vitest'
import type { MoneyCategory } from '../domain/money-category.entity'
import { createMemoryCategoryRepository } from './money-category.memory-repository'

const category = (id: string, ownerId: string | null): MoneyCategory => ({
  id,
  ownerId,
  name: id,
  monthlyBudgetCents: null,
  position: 0,
  split: null,
})

describe('createMemoryCategoryRepository', () => {
  it('lists shared categories and the viewer’s own, never the partner’s', async () => {
    const repo = createMemoryCategoryRepository('me', [
      category('mine', 'me'),
      category('theirs', 'partner'),
      category('ours', null),
    ])
    expect((await repo.listVisible()).map(({ id }) => id)).toEqual(['mine', 'ours'])
  })

  it('saves, replaces and soft-deletes', async () => {
    const repo = createMemoryCategoryRepository('me')
    await repo.save(category('food', 'me'))
    await repo.save({ ...category('food', 'me'), name: 'Eating out' })
    expect((await repo.listVisible()).map(({ name }) => name)).toEqual(['Eating out'])
    await repo.softDelete('food')
    expect(await repo.listVisible()).toEqual([])
  })

  it('remembers categories that were ever made, deleted ones included', async () => {
    const repo = createMemoryCategoryRepository('me', [category('theirs', 'partner')])
    expect(await repo.everMade()).toEqual({ mine: false, us: false })
    await repo.save(category('food', 'me'))
    await repo.softDelete('food')
    expect(await repo.everMade()).toEqual({ mine: true, us: false })
    await repo.save(category('home', null))
    expect(await repo.everMade()).toEqual({ mine: true, us: true })
  })
})
