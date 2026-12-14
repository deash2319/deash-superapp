import type { PhotoComparison } from '../domain/aligner-photo-comparison.entity'
import type { PhotoComparisonRepository } from './aligner-photo-comparison.repository'

type Row = { comparison: PhotoComparison; isDeleted: boolean }

const isPair = (comparison: PhotoComparison, first: string, second: string) =>
  (comparison.earlierCheckinId === first && comparison.laterCheckinId === second) ||
  (comparison.earlierCheckinId === second && comparison.laterCheckinId === first)

/** Comparisons held in memory: the fake for use-case tests and the store behind the sample data. */
export const createMemoryPhotoComparisonRepository = (
  seed: readonly PhotoComparison[] = [],
): PhotoComparisonRepository => {
  const rows = new Map<string, Row>(
    seed.map((comparison) => [comparison.id, { comparison, isDeleted: false }]),
  )
  return {
    findForPair: async (first, second) =>
      [...rows.values()].find((row) => !row.isDeleted && isPair(row.comparison, first, second))
        ?.comparison ?? null,
    save: async (comparison) => {
      rows.set(comparison.id, { comparison, isDeleted: false })
    },
    softDelete: async (id) => {
      const row = rows.get(id)
      if (row) rows.set(id, { ...row, isDeleted: true })
    },
  }
}
