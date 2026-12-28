import { describe, expect, it } from 'vitest'
import type { MoneyCategory } from '../domain/money-category.entity'
import { createMemoryCategoryRepository } from './money-category.memory-repository'
import { deleteCategory } from './money-delete-category.use-case'
import { saveCategory, type CategoryDraft } from './money-save-category.use-case'

const people = { me: { id: 'me', name: 'Deon' }, partner: { id: 'partner', name: 'Ash' } }
const food: MoneyCategory = {
  id: 'food',
  ownerId: 'me',
  name: 'Food',
  monthlyBudgetCents: null,
  position: 0,
  split: null,
}

const setup = () => {
  const categories = createMemoryCategoryRepository('me', [food])
  return { categories, run: saveCategory({ people, categories, newId: () => 'new' }) }
}

const draft = (overrides: Partial<CategoryDraft>): CategoryDraft => ({
  id: null,
  scope: 'mine',
  name: 'Shopping',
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
    expect(await run(draft({ name: ' food ' }))).toEqual({ ok: false, error: 'invalid-input' })
    expect(await run(draft({ name: '' }))).toEqual({ ok: false, error: 'invalid-input' })
    expect(await run(draft({ monthlyBudgetCents: 0 }))).toEqual({
      ok: false,
      error: 'invalid-input',
    })
  })
})

describe('deleteCategory', () => {
  it('removes a category you can see, and nothing else', async () => {
    const { categories } = setup()
    const run = deleteCategory({ categories })
    expect(await run('food')).toEqual({ ok: true, value: null })
    expect(await categories.listVisible()).toEqual([])
    expect(await run('food')).toEqual({ ok: false, error: 'not-found' })
  })
})
