import type { Result } from '@/lib/result'
import type { AlignerError } from '../domain/aligner.constants'
import { trayChangeOf, type TrayChange } from '../domain/aligner-tray-change.entity'
import { advanceTray, type Treatment } from '../domain/aligner-treatment.entity'
import type { NewId } from './aligner.ports'
import type { TrayChangeRepository } from './aligner-tray-change.repository'
import type { TreatmentRepository } from './aligner-treatment.repository'

type StartNextTrayDeps = {
  treatments: TreatmentRepository
  trayChanges: TrayChangeRepository
  newId: NewId
}

/** The tray in use after the change, and the history entry recorded for it (null on the last tray). */
export type NextTray = { treatment: Treatment; trayChange: TrayChange | null }

/**
 * Moves to the next tray, starting from now, and records the change for the history. Gives
 * both back, so the screen can show them without reading everything again.
 */
export const startNextTray =
  ({ treatments, trayChanges, newId }: StartNextTrayDeps) =>
  async (now: Date): Promise<Result<NextTray, AlignerError>> => {
    const current = await treatments.findCurrent()
    if (!current) return { ok: false, error: 'no-treatment' }

    const treatment = advanceTray(current, now)
    // The change goes in first: if saving the treatment then fails, a change dated after the
    // tray in use started is ignored by `trayAt`, so the history never shows a tray never worn.
    const trayChange =
      treatment.currentTray === current.currentTray ? null : trayChangeOf(treatment, newId())
    if (trayChange) await trayChanges.add(trayChange)
    await treatments.save(treatment)
    return { ok: true, value: { treatment, trayChange } }
  }
