import type { OutBreak } from '../domain/aligner-out-break.entity'
import type { OutBreakRepository } from './aligner-out-break.repository'

type Row = { outBreak: OutBreak; isDeleted: boolean }

/** Breaks held in memory: the fake for use-case tests and the store behind the sample data. */
export const createMemoryOutBreakRepository = (
  seed: readonly OutBreak[] = [],
): OutBreakRepository => {
  const rows = new Map<string, Row>(
    seed.map((outBreak) => [outBreak.id, { outBreak, isDeleted: false }]),
  )
  const visible = () => [...rows.values()].filter((row) => !row.isDeleted)
  return {
    listForTreatment: async (treatmentId) =>
      visible()
        .map((row) => row.outBreak)
        .filter((outBreak) => outBreak.treatmentId === treatmentId),
    findById: async (id) => visible().find((row) => row.outBreak.id === id)?.outBreak ?? null,
    save: async (outBreak) => {
      rows.set(outBreak.id, { outBreak, isDeleted: false })
    },
    softDelete: async (id) => {
      const row = rows.get(id)
      if (row) rows.set(id, { ...row, isDeleted: true })
    },
  }
}
