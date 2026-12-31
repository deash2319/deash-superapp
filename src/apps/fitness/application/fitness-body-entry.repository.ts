import type { BodyEntry } from '../domain/fitness-body-entry.entity'
import type { Injury } from '../domain/fitness-injury.entity'

/** A person's check-ins. Private: only ever the signed-in person's own (ADR-0008). */
export type BodyEntryRepository = {
  list: () => Promise<BodyEntry[]>
  /**
   * Saves a day's check-in and the injuries it reports together, or neither. A day saved before is
   * replaced; an injury already open in the same place is not added again.
   */
  save: (entry: BodyEntry, injuries?: readonly Injury[]) => Promise<void>
}
