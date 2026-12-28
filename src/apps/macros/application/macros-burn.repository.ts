import type { Burn } from '../domain/macros-burn.entity'

/** Calories burnt by exercise, shared by other apps through `core.activity_burns`. */
export type BurnRepository = {
  /** The person's live burns since `since`, newest first. */
  listForPerson: (personId: string, since: Date) => Promise<Burn[]>
}
