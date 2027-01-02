import type { MoneyCategory } from './money-category.entity'

/** A category for tests: a big one of Us, unless told otherwise. */
export const testCategory = (
  change: Partial<MoneyCategory> & Pick<MoneyCategory, 'id'>,
): MoneyCategory => ({
  ownerId: null,
  name: change.id.charAt(0).toUpperCase() + change.id.slice(1),
  icon: null,
  parentId: null,
  monthlyBudgetCents: null,
  position: 0,
  split: null,
  ...change,
})
