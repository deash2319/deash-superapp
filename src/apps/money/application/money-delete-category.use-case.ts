import type { Result } from '@/lib/result'
import type { MoneyError } from '../domain/money.constants'
import type { CategoryRepository } from './money-category.repository'
import type { SharedRuleRepository } from './money-shared-rule.repository'
import type { SharedExpenseRepository } from './money-shared-expense.repository'

type DeleteCategoryDeps = {
  categories: CategoryRepository
  expenses: SharedExpenseRepository
  sharedRules: SharedRuleRepository
}

/**
 * Removes a category. What was in a small one moves to its big one, and so
 * does what the sorting was taught about it; what was in any other shows as
 * needing a category again. A big one with small ones in it stays until they are gone.
 */
export const deleteCategory =
  ({ categories, expenses, sharedRules }: DeleteCategoryDeps) =>
  async (id: string): Promise<Result<null, MoneyError>> => {
    const visible = await categories.listVisible()
    const category = visible.find((each) => each.id === id)
    if (!category) return { ok: false, error: 'not-found' }
    if (visible.some(({ parentId }) => parentId === id)) {
      return { ok: false, error: 'has-small-categories' }
    }
    const big = visible.find((each) => each.id === category.parentId)
    if (big) {
      await expenses.moveCategory(id, big.id)
      await sharedRules.moveCategory(id, big.id)
    }
    await categories.softDelete(id)
    return { ok: true, value: null }
  }
