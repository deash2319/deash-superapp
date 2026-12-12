import type { OutBreak } from '../domain/aligner-out-break.entity'

/** Where the times the aligners were out are kept. Reads skip deleted breaks. */
export type OutBreakRepository = {
  listForTreatment: (treatmentId: string) => Promise<OutBreak[]>
  findById: (id: string) => Promise<OutBreak | null>
  /** Adds the break, or replaces the one with the same id. */
  save: (outBreak: OutBreak) => Promise<void>
  /** Marks the break deleted (ADR-0003); it is never removed. */
  softDelete: (id: string) => Promise<void>
}
