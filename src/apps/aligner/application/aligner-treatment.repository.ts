import type { Treatment } from '../domain/aligner-treatment.entity'

/** Where the wearer's treatment is kept. A wearer has at most one current treatment. */
export type TreatmentRepository = {
  /** The wearer's treatment, or null before first-time setup. */
  findCurrent: () => Promise<Treatment | null>
  /** Adds the treatment, or replaces the one with the same id. */
  save: (treatment: Treatment) => Promise<void>
}
