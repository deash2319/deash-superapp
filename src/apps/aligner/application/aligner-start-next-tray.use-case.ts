import type { Result } from '@/lib/result'
import type { AlignerError } from '../domain/aligner.constants'
import { trayChangeOf } from '../domain/aligner-tray-change.entity'
import { advanceTray, type Treatment } from '../domain/aligner-treatment.entity'
import type { NewId } from './aligner.ports'
import type { TrayChangeRepository } from './aligner-tray-change.repository'
import type { TreatmentRepository } from './aligner-treatment.repository'

type StartNextTrayDeps = {
  treatments: TreatmentRepository
  trayChanges: TrayChangeRepository
  newId: NewId
}

/** Moves to the next tray, starting from now, and records the change for the history. */
export const startNextTray =
  ({ treatments, trayChanges, newId }: StartNextTrayDeps) =>
  async (now: Date): Promise<Result<Treatment, AlignerError>> => {
    const current = await treatments.findCurrent()
    if (!current) return { ok: false, error: 'no-treatment' }

    const treatment = advanceTray(current, now)
    // The change goes in first: if saving the treatment then fails, a change dated after the
    // tray in use started is ignored by `trayAt`, so the history never shows a tray never worn.
    if (treatment.currentTray !== current.currentTray) {
      await trayChanges.add(trayChangeOf(treatment, newId()))
    }
    await treatments.save(treatment)
    return { ok: true, value: treatment }
  }
