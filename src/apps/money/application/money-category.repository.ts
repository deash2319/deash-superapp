import type { MoneyCategory } from '../domain/money-category.entity'

/** Where categories are kept. Reads skip deleted ones and other people's private ones. */
export type CategoryRepository = {
  /** The household's shared categories and the signed-in person's own. */
  listVisible: () => Promise<MoneyCategory[]>
  /**
   * Whether the signed-in person ever had a Mine category, and the household an Us one,
   * deleted ones included, so starter categories are only ever added once.
   */
  everMade: () => Promise<{ mine: boolean; us: boolean }>
  /** A shared category that was deleted, which still says which big one it was in. */
  findDeleted: (id: string) => Promise<MoneyCategory | null>
  /** Adds new categories, all of them or none. A small one comes after its big one. */
  add: (categories: readonly MoneyCategory[]) => Promise<void>
  /** Adds the category, or replaces the one with the same id. */
  save: (category: MoneyCategory) => Promise<void>
  /**
   * Marks it deleted (ADR-0003); rows that used it show as having no category, and merchant
   * rules that filed charges into it stop.
   */
  softDelete: (id: string) => Promise<void>
}
