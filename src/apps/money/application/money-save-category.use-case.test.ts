import { describe, expect, it } from 'vitest'
import { testCategory } from '../domain/money-category.fixture'
import { testBill } from '../domain/money-shared-expense.fixture'
import { createMemoryCategoryRepository } from './money-category.memory-repository'
import { createMemorySharedRuleRepository } from './money-shared-rule.memory-repository'
import { createMemorySharedExpenseRepository } from './money-shared-expense.memory-repository'
import { deleteCategory } from './money-delete-category.use-case'
import { saveCategory, type CategoryDraft } from './money-save-category.use-case'

const people = { me: { id: 'me', name: 'Deon' }, partner: { id: 'partner', name: 'Ash' } }
const food = testCategory({ id: 'food', ownerId: 'me' })
const us = [
  testCategory({ id: 'dining', monthlyBudgetCents: 40_000 }),
  testCategory({ id: 'ramen', parentId: 'dining', icon: '🍜' }),
  testCategory({ id: 'travel', position: 1 }),
]

const setup = () => {
  const categories = createMemoryCategoryRepository('me', [food, ...us])
  return { categories, run: saveCategory({ people, categories, newId: () => 'new' }) }
}

const draft = (overrides: Partial<CategoryDraft>): CategoryDraft => ({
  id: null,
  scope: 'mine',
  name: 'Shopping',
  icon: null,
  parentId: null,
  monthlyBudgetCents: null,
  split: null,
  ...overrides,
})

describe('saveCategory', () => {
  it('adds a private category at the end, or a shared one with no owner', async () => {
    const { run } = setup()
    expect(await run(draft({}))).toEqual({
      ok: true,
      value: {
        id: 'new',
        ownerId: 'me',
        name: 'Shopping',
        icon: null,
        parentId: null,
        monthlyBudgetCents: null,
        position: 1,
        split: null,
      },
    })
    const shared = await run(draft({ scope: 'us', name: 'Groceries' }))
    expect(shared.ok && shared.value.ownerId).toBeNull()
  })

  it('sets how an Us category is usually split; half each counts as not set', async () => {
    const { categories, run } = setup()
    const home = draft({ scope: 'us', name: 'Home', split: { personId: 'me', percent: 65 } })
    expect(await run(home)).toMatchObject({
      ok: true,
      value: { split: { personId: 'me', percent: 65 } },
    })
    await run({ ...home, id: 'new', split: { personId: 'partner', percent: 50 } })
    expect((await categories.listVisible()).find(({ id }) => id === 'new')?.split).toBeNull()
  })

  it('refuses a split in Mine, for someone else, or past 100%', async () => {
    const { run } = setup()
    const refused = { ok: false, error: 'invalid-input' }
    const half = { personId: 'me', percent: 40 }
    expect(await run(draft({ split: half }))).toEqual(refused)
    const us = { scope: 'us' as const, name: 'Home' }
    expect(await run(draft({ ...us, split: { ...half, personId: 'stranger' } }))).toEqual(refused)
    expect(await run(draft({ ...us, split: { ...half, percent: 100.5 } }))).toEqual(refused)
  })

  it('sets a budget and renames without changing sides', async () => {
    const { run } = setup()
    const result = await run(
      draft({ id: 'food', scope: 'us', name: 'Eating', monthlyBudgetCents: 60000 }),
    )
    expect(result.ok && result.value).toMatchObject({
      ownerId: 'me',
      name: 'Eating',
      monthlyBudgetCents: 60000,
    })
  })

  it('refuses a clashing name, an empty name and a zero budget', async () => {
    const { run } = setup()
    expect(await run(draft({ name: ' food ' }))).toEqual({ ok: false, error: 'name-taken' })
    expect(await run(draft({ name: '' }))).toEqual({ ok: false, error: 'invalid-input' })
    expect(await run(draft({ monthlyBudgetCents: 0 }))).toEqual({
      ok: false,
      error: 'invalid-input',
    })
  })

  it('puts a small category at the end of its big one, with an icon and no budget or split', async () => {
    const { run } = setup()
    const split = { personId: 'me', percent: 65 }
    const small = draft({ scope: 'us', name: 'Hotpot', icon: '🍲', parentId: 'dining', split })
    expect(await run({ ...small, monthlyBudgetCents: 5000 })).toMatchObject({
      ok: true,
      value: { icon: '🍲', parentId: 'dining', position: 1, monthlyBudgetCents: null, split: null },
    })
    const moved = { ...small, id: 'ramen', name: 'Ramen', parentId: 'travel' }
    expect(await run(moved)).toMatchObject({
      value: { parentId: 'travel', position: 0 },
    })
    expect(await run({ ...moved, parentId: null })).toMatchObject({
      value: { parentId: null, position: 2 },
    })
  })

  it('keeps to two levels, in Us only', async () => {
    const { run } = setup()
    const invalid = { ok: false, error: 'invalid-input' }
    const small = draft({ scope: 'us', name: 'Hotpot', icon: '🍲', parentId: 'ramen' })
    expect(await run(small)).toEqual(invalid)
    expect(await run({ ...small, parentId: 'food' })).toEqual(invalid)
    expect(await run({ ...small, parentId: 'nowhere' })).toEqual(invalid)
    expect(await run({ ...small, scope: 'mine', parentId: 'dining' })).toEqual(invalid)
    expect(await run({ ...small, id: 'travel', parentId: 'travel' })).toEqual(invalid)
    expect(await run({ ...small, id: 'dining', parentId: 'travel' })).toEqual({
      ok: false,
      error: 'has-small-categories',
    })
  })

  it('asks for one emoji, and always for one on a small category', async () => {
    const { run } = setup()
    const invalid = { ok: false, error: 'invalid-input' }
    expect(await run(draft({ icon: 'Hi' }))).toEqual(invalid)
    expect(await run(draft({ scope: 'us', name: 'Hotpot', parentId: 'dining' }))).toEqual(invalid)
  })
})

describe('deleteCategory', () => {
  const bills = [testBill('supper', { categoryId: 'ramen' }), testBill('hotel')]

  it('removes a category you can see, and nothing else', async () => {
    const { categories } = setup()
    const run = deleteCategory({
      categories,
      expenses: createMemorySharedExpenseRepository(),
      sharedRules: createMemorySharedRuleRepository(),
    })
    expect(await run('food')).toEqual({ ok: true, value: null })
    expect((await categories.listVisible()).map(({ id }) => id)).toEqual(us.map(({ id }) => id))
    expect(await run('food')).toEqual({ ok: false, error: 'not-found' })
  })

  it('moves the bills of a small one to its big one, which cannot go before its small ones', async () => {
    const { categories } = setup()
    const expenses = createMemorySharedExpenseRepository(bills)
    const sharedRules = createMemorySharedRuleRepository()
    await sharedRules.save({ match: 'ippudo', categoryId: 'ramen' })
    const run = deleteCategory({ categories, expenses, sharedRules })
    expect(await run('dining')).toEqual({ ok: false, error: 'has-small-categories' })
    expect(await run('ramen')).toEqual({ ok: true, value: null })
    expect(await expenses.list()).toEqual([
      { ...bills[0], categoryId: 'dining', sortedBy: 'person' },
      bills[1],
    ])
    expect(sharedRules.list()).toEqual([{ match: 'ippudo', categoryId: 'dining' }])
    expect(await run('dining')).toEqual({ ok: true, value: null })
  })
})
