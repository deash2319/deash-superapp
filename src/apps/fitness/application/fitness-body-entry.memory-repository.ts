import type { BodyEntry } from '../domain/fitness-body-entry.entity'
import { isActiveInjury, type Injury } from '../domain/fitness-injury.entity'
import type { BodyEntryRepository } from './fitness-body-entry.repository'
import type { RowRepository } from './fitness-rows.repository'

/** Check-ins held in memory, for tests and the sample data. */
export const createMemoryBodyEntries = (
  seed: readonly BodyEntry[],
  injuries: RowRepository<Injury>,
): BodyEntryRepository => {
  const keyOf = (entry: BodyEntry) => `${entry.personId}/${entry.feltOn}`
  const entries = new Map(seed.map((entry) => [keyOf(entry), entry]))
  return {
    list: async () => [...entries.values()],
    save: async (entry, reported = []) => {
      const before = entries.get(keyOf(entry))
      entries.set(keyOf(entry), { ...entry, id: before?.id ?? entry.id })
      const open = (await injuries.list()).filter(isActiveInjury)
      for (const injury of reported) {
        const isKnown = open.some(
          (one) =>
            one.personId === injury.personId &&
            one.area === injury.area &&
            one.side === injury.side,
        )
        if (!isKnown) await injuries.save(injury)
      }
    },
  }
}
