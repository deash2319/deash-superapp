import { describe, expect, it } from 'vitest'
import type { MoneyCategory } from '../domain/money-category.entity'
import { DEFAULT_MINE_CATEGORIES, DEFAULT_US_CATEGORIES } from '../domain/money.constants'
import { addStarterCategories } from './money-add-starter-categories.use-case'
import { createMemoryCategoryRepository } from './money-category.memory-repository'

const people = { me: { id: 'me', name: 'Deon' }, partner: { id: 'partner', name: 'Ash' } }

const setup = (seed: MoneyCategory[] = []) => {
  const categories = createMemoryCategoryRepository('me', seed)
  let next = 0
  const run = addStarterCategories({ people, categories, newId: () => `id-${next++}` })
  return { categories, run }
}

const category = (id: string, ownerId: string | null): MoneyCategory => ({
  id,
  ownerId,
  name: id,
  monthlyBudgetCents: null,
  position: 0,
  split: null,
})

describe('addStarterCategories', () => {
  it('adds the starter Mine and Us categories the first time, in order', async () => {
    const { categories, run } = setup()
    const total = DEFAULT_MINE_CATEGORIES.length + DEFAULT_US_CATEGORIES.length
    expect(await run()).toEqual({ ok: true, value: { added: total } })
    const visible = await categories.listVisible()
    expect(visible.filter((c) => c.ownerId === 'me').map((c) => c.name)).toEqual([
      ...DEFAULT_MINE_CATEGORIES,
    ])
    expect(visible.filter((c) => c.ownerId === null).map((c) => c.position)).toEqual(
      DEFAULT_US_CATEGORIES.map((_, position) => position),
    )
  })

  it('adds nothing the second time', async () => {
    const { run } = setup()
    await run()
    expect(await run()).toEqual({ ok: true, value: { added: 0 } })
  })

  it('only adds Mine when the household already has Us categories', async () => {
    const { run } = setup([category('home', null), category('partners', 'partner')])
    expect(await run()).toEqual({ ok: true, value: { added: DEFAULT_MINE_CATEGORIES.length } })
  })

  it('never brings starters back after every category was deleted', async () => {
    const { categories, run } = setup([category('food', 'me'), category('home', null)])
    await categories.softDelete('food')
    await categories.softDelete('home')
    expect(await run()).toEqual({ ok: true, value: { added: 0 } })
  })
})
