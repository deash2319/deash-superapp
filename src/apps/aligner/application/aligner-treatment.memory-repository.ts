import type { Treatment } from '../domain/aligner-treatment.entity'
import type { TreatmentRepository } from './aligner-treatment.repository'

/** Treatments held in memory: the fake for use-case tests and the store behind the sample data. */
export const createMemoryTreatmentRepository = (
  seed: readonly Treatment[] = [],
): TreatmentRepository => {
  const rows = new Map(seed.map((treatment) => [treatment.id, treatment]))
  return {
    findCurrent: async () => [...rows.values()].at(-1) ?? null,
    save: async (treatment) => {
      rows.set(treatment.id, treatment)
    },
  }
}
