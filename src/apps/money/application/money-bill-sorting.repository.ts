import type { Result } from '@/lib/result'
import type { MoneyCategory } from '../domain/money-category.entity'
import type { SharedCategoryRule } from '../domain/money-shared-rule.entity'

/** A bill of Us that waits for a category: nothing more than the sorting may know. */
export type BillToSort = { id: string; householdId: string; description: string }

/** What a household's bills are sorted with. */
export type SortingHousehold = {
  /** The live shared ones, never anyone's own. */
  categories: readonly MoneyCategory[]
  rules: readonly SharedCategoryRule[]
  /** Everyone whose name must not leave the app: the two people and their friends. */
  names: readonly string[]
}

/** What the background sorting reads and writes, across every household (ADR-0033). Us only. */
export type BillSortingRepository = {
  /** Hands out bills to sort, oldest first, and counts a try for each. Never one bill twice. */
  take: (limit: number) => Promise<BillToSort[]>
  household: (householdId: string) => Promise<SortingHousehold>
  /**
   * Files a bill that is still blank and still says the same; null leaves it for a person, and it
   * is not asked about again. Answers whether it did.
   */
  file: (bill: BillToSort, categoryId: string | null) => Promise<boolean>
}

/**
 * Picks a category from the list for each description, by its place in the list; null when none
 * clearly fits. A description it gave no answer for is left out.
 */
export type CategoryPicker = (question: {
  descriptions: readonly string[]
  /** Names, a small one with its big one: `Food > Ramen`. */
  categories: readonly string[]
}) => Promise<Result<ReadonlyMap<number, number | null>, 'failed'>>
