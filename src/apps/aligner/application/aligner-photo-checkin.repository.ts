import type { PhotoCheckin } from '../domain/aligner-photo-checkin.entity'

/** Where the weekly photo check-ins are kept. Reads skip deleted check-ins. */
export type PhotoCheckinRepository = {
  listForTreatment: (treatmentId: string) => Promise<PhotoCheckin[]>
  findById: (id: string) => Promise<PhotoCheckin | null>
  /** Adds the check-in, or replaces the one with the same id. */
  save: (checkin: PhotoCheckin) => Promise<void>
  /** Marks the check-in deleted (ADR-0003); it and its photos are never removed. */
  softDelete: (id: string) => Promise<void>
}
