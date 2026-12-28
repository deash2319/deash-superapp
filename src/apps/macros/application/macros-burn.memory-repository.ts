import type { Burn } from '../domain/macros-burn.entity'
import type { BurnRepository } from './macros-burn.repository'

/** Burns held in memory, for tests and sample data (ADR-0007). */
export const createMemoryBurnRepository = (
  seed: readonly (Burn & { personId: string })[] = [],
): BurnRepository => ({
  listForPerson: async (personId, since) =>
    seed
      .filter((burn) => burn.personId === personId && burn.burnedAt >= since)
      .toSorted((a, b) => b.burnedAt.getTime() - a.burnedAt.getTime())
      .map(({ id, appSlug, burnedAt, kcal }) => ({ id, appSlug, burnedAt, kcal })),
})
