import type { PersonSplit } from './money-split.entity'

/**
 * A spending category. Mine categories belong to one person and only they can see them;
 * Us categories (no owner) are shared by the household. A budget is optional and monthly.
 */
export type MoneyCategory = {
  id: string
  /** Null for a shared Us category. */
  ownerId: string | null
  name: string
  monthlyBudgetCents: number | null
  position: number
  /** Us only: how a new bill here is split to start with. Null splits it evenly. */
  split: PersonSplit | null
}

export const isSharedCategory = (category: MoneyCategory) => category.ownerId === null

/** Mine categories for one person, or the household's Us categories, in their set order. */
export const categoriesFor = (
  categories: readonly MoneyCategory[],
  scope: { ownerId: string } | 'us',
) =>
  categories
    .filter((category) =>
      scope === 'us' ? category.ownerId === null : category.ownerId === scope.ownerId,
    )
    .sort((a, b) => a.position - b.position || a.name.localeCompare(b.name))

/** Whether a new name would clash with another live category in the same scope. */
export const isNameTaken = (
  categories: readonly MoneyCategory[],
  draft: { name: string; ownerId: string | null; exceptId?: string },
) =>
  categories.some(
    (category) =>
      category.id !== draft.exceptId &&
      category.ownerId === draft.ownerId &&
      category.name.trim().toLowerCase() === draft.name.trim().toLowerCase(),
  )
