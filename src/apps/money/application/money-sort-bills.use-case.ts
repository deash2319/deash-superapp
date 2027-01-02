import { categoriesFor, type MoneyCategory } from '../domain/money-category.entity'
import { withoutNames } from '../domain/money-private-words.entity'
import { rememberedCategory } from '../domain/money-shared-rule.entity'
import type {
  BillSortingRepository,
  BillToSort,
  CategoryPicker,
} from './money-bill-sorting.repository'

/** Bills in one run; the hourly check takes the rest. */
export const SORT_BATCH = 50
/** Bills in one question, so that the answer stays short. */
export const PICK_BATCH = 20

type SortBillsDeps = {
  bills: BillSortingRepository
  pick: CategoryPicker
  /** Told when something broke; the bills are tried again later. */
  onError: (error: unknown) => void
}

/** How a run went. `unsure` bills are left for a person; `failed` ones are tried again. */
export type SortRun = { taken: number; filed: number; unsure: number; failed: number }

const fullName = ({ name, parentId }: MoneyCategory, all: readonly MoneyCategory[]) => {
  const big = all.find(({ id }) => id === parentId)
  return big ? `${big.name} > ${name}` : name
}

/**
 * Files the bills of Us that were added without a category: as one of you corrected a bill like it
 * before, or else as `pick` chooses from the household's own list. It is asked only about the
 * description, and nobody's name goes along. A bill someone filed meanwhile is left alone.
 */
export const sortBills =
  ({ bills, pick, onError }: SortBillsDeps) =>
  async (): Promise<SortRun> => {
    const taken = await bills.take(SORT_BATCH)
    const run: SortRun = { taken: taken.length, filed: 0, unsure: 0, failed: 0 }

    const file = async (bill: BillToSort, categoryId: string | null) => {
      const isDone = await bills.file(bill, categoryId)
      if (isDone) run[categoryId === null ? 'unsure' : 'filed'] += 1
    }

    const sortHousehold = async (householdId: string, waiting: readonly BillToSort[]) => {
      const { categories: all, rules, names } = await bills.household(householdId)
      const categories = categoriesFor(all, 'us')
      const known = rules.filter((rule) => categories.some(({ id }) => id === rule.categoryId))
      const unknown: BillToSort[] = []
      for (const bill of waiting) {
        const remembered = rememberedCategory(known, bill.description)
        if (remembered) await file(bill, remembered)
        else unknown.push(bill)
      }
      if (categories.length === 0) return
      for (let from = 0; from < unknown.length; from += PICK_BATCH) {
        const asked = unknown.slice(from, from + PICK_BATCH)
        const answer = await pick({
          descriptions: asked.map(({ description }) => withoutNames(description, names)),
          categories: categories.map((category) =>
            withoutNames(fullName(category, categories), names),
          ),
        })
        for (const [index, bill] of asked.entries()) {
          const choice = answer.ok ? answer.value.get(index) : undefined
          if (choice === undefined) run.failed += 1
          // A place that is not in the list is no answer either, and asking again would not help.
          else await file(bill, choice === null ? null : (categories[choice]?.id ?? null))
        }
      }
    }

    for (const [householdId, waiting] of Map.groupBy(taken, (bill) => bill.householdId)) {
      try {
        await sortHousehold(householdId, waiting)
      } catch (error) {
        onError(error)
      }
    }
    return run
  }
