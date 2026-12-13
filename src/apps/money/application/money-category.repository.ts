import type { MoneyCategory } from '../domain/money-category.entity'

/** Where categories are kept. Reads skip deleted ones and other people's private ones. */
export type CategoryRepository = {
  /** The household's shared categories and the signed-in person's own. */
  listVisible: () => Promise<MoneyCategory[]>
  /** Adds the category, or replaces the one with the same id. */
  save: (category: MoneyCategory) => Promise<void>
  /** Marks it deleted (ADR-0003); rows that used it show as having no category. */
  softDelete: (id: string) => Promise<void>
}
