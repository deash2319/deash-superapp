import type { TrayChange } from '../domain/aligner-tray-change.entity'
import type { TrayChangeRepository } from './aligner-tray-change.repository'

/** Tray changes held in memory: the fake for use-case tests and the store behind the sample data. */
export const createMemoryTrayChangeRepository = (
  seed: readonly TrayChange[] = [],
): TrayChangeRepository => {
  const rows = [...seed]
  return {
    listForTreatment: async (treatmentId) =>
      rows
        .filter((change) => change.treatmentId === treatmentId)
        .toSorted((a, b) => a.startedAt.getTime() - b.startedAt.getTime()),
    add: async (change) => {
      rows.push(change)
    },
  }
}
