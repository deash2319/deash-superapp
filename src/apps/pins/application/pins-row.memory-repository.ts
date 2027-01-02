import type { Place } from '../domain/pins-place.entity'
import type { PlaceRepository } from './pins-place.repository'
import type { RowRepository } from './pins-row.repository'

type Stored<T> = { row: T; isDeleted: boolean }

/** Rows held in memory: the fake for use-case tests and the store behind the sample places. */
export const createMemoryRowRepository = <T extends { id: string }>(
  seed: readonly T[] = [],
  /** What the database would change on a save, such as the version. */
  onSave: (row: T) => T = (row) => row,
): RowRepository<T> => {
  const rows = new Map<string, Stored<T>>(seed.map((row) => [row.id, { row, isDeleted: false }]))
  const visible = () =>
    [...rows.values()].filter((stored) => !stored.isDeleted).map((stored) => stored.row)
  const mark = (id: string, isDeleted: boolean) => {
    const stored = rows.get(id)
    if (!stored || stored.isDeleted === isDeleted) return false
    rows.set(id, { ...stored, isDeleted })
    return true
  }
  return {
    list: async () => visible(),
    findById: async (id) => visible().find((row) => row.id === id) ?? null,
    save: async (given) => {
      const row = onSave(given)
      rows.set(row.id, { row, isDeleted: false })
      return row
    },
    softDelete: async (id) => {
      mark(id, true)
    },
    restore: async (id) => mark(id, false),
  }
}

/** Places in memory, where every save gives a new version as the database does. */
export const createMemoryPlaceRepository = (seed: readonly Place[] = []): PlaceRepository => {
  let saves = 0
  const rows = createMemoryRowRepository(seed, (place) => {
    saves += 1
    return { ...place, version: `saved-${saves}` }
  })
  return {
    ...rows,
    saveIfSame: async (place) => {
      const current = await rows.findById(place.id)
      return current?.version === place.version ? rows.save(place) : null
    },
  }
}
