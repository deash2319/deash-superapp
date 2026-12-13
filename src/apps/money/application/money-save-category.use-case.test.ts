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
  ...overrides,
})

describe('saveCategory', () => {
  it('adds a private category at the end, or a shared one with no owner', async () => {
    const { run } = setup()
    expect(await run(draft({}))).toEqual({
      ok: true,
      value: { id: 'new', ownerId: 'me', name: 'Shopping', monthlyBudgetCents: null, position: 1 },
    })
    const shared = await run(draft({ scope: 'us', name: 'Groceries' }))
    expect(shared.ok && shared.value.ownerId).toBeNull()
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
