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
  /** One emoji, for the lists; null shows the first letter of the name. */
  icon: string | null
  /** The big category a small one is in. Null for a big one, and for every one in Mine. */
  parentId: string | null
  /** A small category has none of its own: it counts toward its big one's. */
  monthlyBudgetCents: number | null
  position: number
  /**
   * Us only: how a new bill here is split to start with. Null splits it evenly. A small category
   * takes its big one's.
   */
  split: PersonSplit | null
}

export const isSharedCategory = (category: MoneyCategory) => category.ownerId === null

/** A big category with the small ones in it, each in their set order. */
export type CategoryGroup = { big: MoneyCategory; small: MoneyCategory[] }

const inOrder = (a: MoneyCategory, b: MoneyCategory) =>
  a.position - b.position || a.name.localeCompare(b.name)

/** Categories as their two levels. A small one whose big one is not there counts as big. */
export const groupCategories = (categories: readonly MoneyCategory[]): CategoryGroup[] => {
  const there = new Set(categories.map(({ id }) => id))
  const isBig = ({ parentId }: MoneyCategory) => parentId === null || !there.has(parentId)
  return categories
    .filter(isBig)
    .sort(inOrder)
    .map((big) => ({
      big,
      small: categories.filter(({ parentId }) => parentId === big.id).sort(inOrder),
    }))
}

/**
 * The big category that a bill counts toward, whose budget and usual split it takes: the one it is
 * in, or the one around that. Null when it is in none.
 */
export const bigOf = (categories: readonly MoneyCategory[], categoryId: string | null) => {
  const category = categories.find(({ id }) => id === categoryId)
  return categories.find(({ id }) => id === category?.parentId) ?? category ?? null
}

/**
 * Mine categories for one person, or the household's Us categories, in their set order, with the
 * small ones right after their big one.
 */
export const categoriesFor = (
  categories: readonly MoneyCategory[],
  scope: { ownerId: string } | 'us',
) =>
  groupCategories(
    categories.filter((category) =>
      scope === 'us' ? category.ownerId === null : category.ownerId === scope.ownerId,
    ),
  ).flatMap(({ big, small }) => [big, ...small])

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
