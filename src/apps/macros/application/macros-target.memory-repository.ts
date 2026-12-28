import type { Targets } from '../domain/macros-target.entity'
import type { TargetRepository } from './macros-target.repository'

/** Targets held in memory: the fake for use-case tests and the store behind the sample data. */
export const createMemoryTargetRepository = (seed: readonly Targets[] = []): TargetRepository => {
  const rows = new Map(seed.map((targets) => [targets.personId, targets]))
  return {
    findForPerson: async (personId) => rows.get(personId) ?? null,
    save: async (targets) => {
      rows.set(targets.personId, targets)
    },
  }
}
