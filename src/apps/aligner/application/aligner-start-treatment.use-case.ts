import type { Result } from '@/lib/result'
import type { AlignerError } from '../domain/aligner.constants'
import { trayChangeOf } from '../domain/aligner-tray-change.entity'
import {
  treatmentSettingsSchema,
  type Treatment,
  type TreatmentSettings,
} from '../domain/aligner-treatment.entity'
import type { NewId } from './aligner.ports'
import type { TrayChangeRepository } from './aligner-tray-change.repository'
import type { TreatmentRepository } from './aligner-treatment.repository'

type StartTreatmentDeps = {
  treatments: TreatmentRepository
  trayChanges: TrayChangeRepository
  newId: NewId
  wearerId: string
}

/**
 * First-time setup: starts tracking a treatment from the numbers the wearer entered, and starts
 * its tray history. Starting part-way through, tray 1 is taken to have begun with the treatment;
 * the trays in between were never recorded.
 */
export const startTreatment =
  ({ treatments, trayChanges, newId, wearerId }: StartTreatmentDeps) =>
  async (settings: TreatmentSettings): Promise<Result<Treatment, AlignerError>> => {
    const parsed = treatmentSettingsSchema.safeParse(settings)
    if (!parsed.success) return { ok: false, error: 'invalid-input' }
    if (await treatments.findCurrent()) return { ok: false, error: 'already-started' }

    const treatment: Treatment = { id: newId(), wearerId, ...parsed.data }
    // The treatment first: each change points at it.
    await treatments.save(treatment)
    if (treatment.currentTray > 1 && treatment.startedAt < treatment.trayStartedAt) {
      await trayChanges.add({
        id: newId(),
        treatmentId: treatment.id,
        tray: 1,
        startedAt: treatment.startedAt,
      })
    }
    await trayChanges.add(trayChangeOf(treatment, newId()))
    return { ok: true, value: treatment }
  }
