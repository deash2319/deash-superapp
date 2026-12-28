import type { Settlement } from '../domain/money-shared-expense.entity'
import { createMemoryRows } from './money-rows.memory-repository'
import type { SettlementRepository } from './money-settlement.repository'

/** Settlements in memory. */
export const createMemorySettlementRepository = (
  seed: readonly Settlement[] = [],
): SettlementRepository => {
  const rows = createMemoryRows(seed)
  return {
    list: async () => rows.visible(),
    save: async (settlement) => rows.put(settlement),
    softDelete: async (id) => rows.softDelete(id),
  }
}
