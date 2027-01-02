import { describe, expect, it } from 'vitest'
import type { MoneyCategory } from '../domain/money-category.entity'
import { groupCategories } from '../domain/money-category.entity'
import { testCategory } from '../domain/money-category.fixture'
import { DEFAULT_MINE_CATEGORIES, DEFAULT_US_CATEGORIES } from '../domain/money.constants'
import { addStarterCategories } from './money-add-starter-categories.use-case'
import { createMemoryCategoryRepository } from './money-category.memory-repository'
import { createMemorySplitPresetRepository } from './money-split-preset.memory-repository'

const people = { me: { id: 'me', name: 'Deon' }, partner: { id: 'partner', name: 'Ash' } }

const setup = (seed: MoneyCategory[] = []) => {
  const categories = createMemoryCategoryRepository('me', seed)
  const presets = createMemorySplitPresetRepository()
  let next = 0
  const run = addStarterCategories({ people, categories, presets, newId: () => `id-${next++}` })
  return { categories, presets, run }
}

const category = (id: string, ownerId: string | null) => testCategory({ id, ownerId })

describe('addStarterCategories', () => {
  it('adds the starter Mine and Us categories the first time, in order', async () => {
    const { categories, run } = setup()
    const small = DEFAULT_US_CATEGORIES.flatMap((big) => [...big.small])
    const total = DEFAULT_MINE_CATEGORIES.length + DEFAULT_US_CATEGORIES.length + small.length
    expect(await run()).toEqual({ ok: true, value: { added: total } })
    const visible = await categories.listVisible()
    expect(visible.filter((c) => c.ownerId === 'me').map((c) => c.name)).toEqual([
      ...DEFAULT_MINE_CATEGORIES,
    ])
    const groups = groupCategories(visible.filter((c) => c.ownerId === null))
    expect(
      groups.map((group) => ({
        name: group.big.name,
        icon: group.big.icon,
        small: group.small.map(({ name, icon }) => [name, icon]),
      })),
    ).toEqual(DEFAULT_US_CATEGORIES)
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
  it('gives a new household five stops, and does not count them', async () => {
    const { presets, run } = setup([category('food', 'me'), category('home', null)])
    expect(await run()).toEqual({ ok: true, value: { added: 0 } })
    const stops = await presets.list()
    expect(stops.map(({ percent }) => percent)).toEqual([0, 35, 50, 65, 100])
    expect(stops.every(({ personId }) => personId === 'me')).toBe(true)
  })

  it('removing stops never brings the starters back', async () => {
    const { presets, run } = setup()
    await run()
    for (const { id } of await presets.list()) await presets.softDelete(id)
    await run()
    expect(await presets.list()).toEqual([])
  })
})
