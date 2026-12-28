import type {
  SharedTreatment,
  SharedTreatmentRepository,
} from './aligner-shared-treatment.repository'

/** Another wearer's treatment held in memory: the fake for tests and the sample to view. */
export const createMemorySharedTreatmentRepository = (
  seed: SharedTreatment | null = null,
): SharedTreatmentRepository => ({
  findShared: async () => seed,
})
