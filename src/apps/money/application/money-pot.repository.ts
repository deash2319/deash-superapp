import type { Pot, PotContribution } from '../domain/money-pot.entity'

/** Where shared savings pots and the money put into them are kept. */
export type PotRepository = {
  listPots: () => Promise<Pot[]>
  findPot: (id: string) => Promise<Pot | null>
  savePot: (pot: Pot) => Promise<void>
  softDeletePot: (id: string) => Promise<void>
  listContributions: () => Promise<PotContribution[]>
  saveContribution: (contribution: PotContribution) => Promise<void>
  softDeleteContribution: (id: string) => Promise<void>
}
