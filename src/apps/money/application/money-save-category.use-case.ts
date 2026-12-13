import type { Result } from '@/lib/result'
import { isNameTaken, type MoneyCategory } from '../domain/money-category.entity'
import { cleanText } from '../domain/money-text.entity'
import { MAX_NAME_LENGTH, type MoneyError } from '../domain/money.constants'
import type { CategoryRepository } from './money-category.repository'
import type { MoneyPeople, NewId } from './money.ports'

/** `id` null adds a category; `scope` only matters then, as a category never changes sides. */
export type CategoryDraft = {
  id: string | null
  scope: 'mine' | 'us'
  name: string
  monthlyBudgetCents: number | null
}

type SaveCategoryDeps = { people: MoneyPeople; categories: CategoryRepository; newId: NewId }

/** Adds or renames a category and sets its monthly budget. */
export const saveCategory =
  ({ people, categories, newId }: SaveCategoryDeps) =>
  async (draft: CategoryDraft): Promise<Result<MoneyCategory, MoneyError>> => {
    const name = cleanText(draft.name, MAX_NAME_LENGTH)
    const budget = draft.monthlyBudgetCents
    if (name === null || (budget !== null && (!Number.isInteger(budget) || budget <= 0))) {
      return { ok: false, error: 'invalid-input' }
    }
    const visible = await categories.listVisible()
    const existing = draft.id ? visible.find((category) => category.id === draft.id) : undefined
    if (draft.id && !existing) return { ok: false, error: 'not-found' }

    const ownerId = existing ? existing.ownerId : draft.scope === 'mine' ? people.me.id : null
    if (isNameTaken(visible, { name, ownerId, exceptId: existing?.id })) {
      return { ok: false, error: 'invalid-input' }
    }
    const sameSide = visible.filter((category) => category.ownerId === ownerId)
    const category: MoneyCategory = {
      id: existing?.id ?? newId(),
      ownerId,
      name,
      monthlyBudgetCents: budget,
      position: existing?.position ?? Math.max(-1, ...sameSide.map(({ position }) => position)) + 1,
    }
    await categories.save(category)
    return { ok: true, value: category }
  }
