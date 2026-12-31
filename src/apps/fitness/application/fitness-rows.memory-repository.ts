import { createMemoryBodyEntries } from './fitness-body-entry.memory-repository'
import type { FitnessRepositories } from './fitness.ports'
import type { RestorableRows } from './fitness-rows.repository'

/** Rows held in memory: the fake for use-case tests and the store behind the sample data. */
export const createMemoryRows = <T extends { id: string }>(
  seed: readonly T[] = [],
): RestorableRows<T> => {
  const rows = new Map(seed.map((row) => [row.id, { row, isDeleted: false }]))
  const live = (id: string) => {
    const entry = rows.get(id)
    return entry && !entry.isDeleted ? entry.row : null
  }
  return {
    list: async () => [...rows.values()].filter((e) => !e.isDeleted).map((e) => e.row),
    findById: async (id) => live(id),
    save: async (row) => {
      rows.set(row.id, { row, isDeleted: false })
    },
    remove: async (id) => {
      const entry = rows.get(id)
      if (entry) rows.set(id, { ...entry, isDeleted: true })
    },
    findDeleted: async (id) => {
      const entry = rows.get(id)
      return entry?.isDeleted ? entry.row : null
    },
    restore: async (id) => {
      const entry = rows.get(id)
      if (entry) rows.set(id, { ...entry, isDeleted: false })
    },
  }
}

export type FitnessSeed = {
  [K in keyof FitnessRepositories]?: Parameters<FitnessRepositories[K]['save']>[0][]
}

/** Every fitness table in memory, optionally seeded: tests and the sample data both use this. */
export const createMemoryFitnessRepositories = (seed: FitnessSeed = {}): FitnessRepositories => {
  const injuries = createMemoryRows(seed.injuries)
  return {
    exercises: createMemoryRows(seed.exercises),
    workouts: createMemoryRows(seed.workouts),
    liftSets: createMemoryRows(seed.liftSets),
    cardioEntries: createMemoryRows(seed.cardioEntries),
    routines: createMemoryRows(seed.routines),
    repMaxes: createMemoryRows(seed.repMaxes),
    injuries,
    bodyWeights: createMemoryRows(seed.bodyWeights),
    bodyEntries: createMemoryBodyEntries(seed.bodyEntries ?? [], injuries),
  }
}
