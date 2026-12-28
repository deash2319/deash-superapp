import type { Result } from '@/lib/result'
import type { MoneyCategory } from '../domain/money-category.entity'
import {
  DEFAULT_MINE_CATEGORIES,
  DEFAULT_US_CATEGORIES,
  type MoneyError,
} from '../domain/money.constants'
import type { CategoryRepository } from './money-category.repository'
import type { MoneyPeople, NewId } from './money.ports'

type AddStarterCategoriesDeps = {
  people: MoneyPeople
  categories: CategoryRepository
  newId: NewId
}

const starters = (names: readonly string[], ownerId: string | null, newId: NewId) =>
  names.map((name, position): MoneyCategory => ({
    id: newId(),
    ownerId,
    name,
    monthlyBudgetCents: null,
    position,
    split: null,
  }))

/**
 * Gives a new person their starter Mine categories, and a new household its Us ones, the first
 * time Money opens. Once either side has ever had a category, deleted ones included, it is left
 * alone, so removing every category never brings the starters back.
 */
export const addStarterCategories =
  ({ people, categories, newId }: AddStarterCategoriesDeps) =>
  async (): Promise<Result<{ added: number }, MoneyError>> => {
    const made = await categories.everMade()
    const toAdd = [
      ...(made.mine ? [] : starters(DEFAULT_MINE_CATEGORIES, people.me.id, newId)),
      ...(made.us ? [] : starters(DEFAULT_US_CATEGORIES, null, newId)),
    ]
    for (const category of toAdd) await categories.save(category)
    return { ok: true, value: { added: toAdd.length } }
  }
