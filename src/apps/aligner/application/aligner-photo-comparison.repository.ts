import type { PhotoComparison } from '../domain/aligner-photo-comparison.entity'

/** Saved AI comparisons, at most one standing per pair of check-ins. */
export type PhotoComparisonRepository = {
  /** The standing comparison of two check-ins, whichever order they are given in. */
  findForPair: (firstCheckinId: string, secondCheckinId: string) => Promise<PhotoComparison | null>
  save: (comparison: PhotoComparison) => Promise<void>
  /** Marks a comparison deleted, as "Run again" does before saving the new one (ADR-0003). */
  softDelete: (id: string) => Promise<void>
}
