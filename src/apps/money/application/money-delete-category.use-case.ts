import type { Result } from '@/lib/result'
import type { MoneyError } from '../domain/money.constants'
import type { CategoryRepository } from './money-category.repository'

/** Removes a category; what was in it shows as needing a category again. */
export const deleteCategory =
  ({ categories }: { categories: CategoryRepository }) =>
  async (id: string): Promise<Result<null, MoneyError>> => {
    const visible = await categories.listVisible()
    if (!visible.some((category) => category.id === id)) return { ok: false, error: 'not-found' }
    await categories.softDelete(id)
    return { ok: true, value: null }
  }
