import type { PhotoCheckin } from '../domain/aligner-photo-checkin.entity'
import type { PhotoCheckinRepository } from './aligner-photo-checkin.repository'

type Row = { checkin: PhotoCheckin; isDeleted: boolean }

/** Check-ins held in memory: the fake for use-case tests and the store behind the sample data. */
export const createMemoryPhotoCheckinRepository = (
  seed: readonly PhotoCheckin[] = [],
): PhotoCheckinRepository => {
  const rows = new Map<string, Row>(
    seed.map((checkin) => [checkin.id, { checkin, isDeleted: false }]),
  )
  const visible = () => [...rows.values()].filter((row) => !row.isDeleted)
  return {
    listForTreatment: async (treatmentId) =>
      visible()
        .map((row) => row.checkin)
        .filter((checkin) => checkin.treatmentId === treatmentId),
    findById: async (id) => visible().find((row) => row.checkin.id === id)?.checkin ?? null,
    save: async (checkin) => {
      rows.set(checkin.id, { checkin, isDeleted: false })
    },
    softDelete: async (id) => {
      const row = rows.get(id)
      if (row) rows.set(id, { ...row, isDeleted: true })
    },
  }
}
