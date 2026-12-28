import type { Settlement } from '../domain/money-shared-expense.entity'

/** Where paying each other back is recorded. */
export type SettlementRepository = {
  list: () => Promise<Settlement[]>
  save: (settlement: Settlement) => Promise<void>
  softDelete: (id: string) => Promise<void>
}
