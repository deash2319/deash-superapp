import type { TrayChange } from '../domain/aligner-tray-change.entity'

/** Where each tray change is kept, so past days show the tray worn then. Reads skip deleted rows. */
export type TrayChangeRepository = {
  /** A treatment's changes, oldest first. */
  listForTreatment: (treatmentId: string) => Promise<TrayChange[]>
  /** Records a change. Changes are only added, never edited. */
  add: (change: TrayChange) => Promise<void>
}
