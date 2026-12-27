import type { Pot, PotContribution } from '../domain/money-pot.entity'
import type { PotRepository } from './money-pot.repository'
import { createMemoryRows } from './money-rows.memory-repository'

/** Pots and contributions in memory. */
export const createMemoryPotRepository = (
  seed: { pots?: readonly Pot[]; contributions?: readonly PotContribution[] } = {},
): PotRepository => {
  const pots = createMemoryRows(seed.pots)
  const contributions = createMemoryRows(seed.contributions)
  return {
    listPots: async () => pots.visible(),
    findPot: async (id) => pots.find(id),
    savePot: async (pot) => pots.put(pot),
    softDeletePot: async (id) => pots.softDelete(id),
    listContributions: async () => contributions.visible(),
    saveContribution: async (contribution) => contributions.put(contribution),
    softDeleteContribution: async (id) => contributions.softDelete(id),
  }
}
