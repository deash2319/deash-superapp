import type { OutBreak } from '../domain/aligner-out-break.entity'
import type { PhotoCheckin } from '../domain/aligner-photo-checkin.entity'
import type { TrayChange } from '../domain/aligner-tray-change.entity'
import type { Treatment } from '../domain/aligner-treatment.entity'
import type { OutBreakRepository } from './aligner-out-break.repository'
import type { PhotoCheckinRepository } from './aligner-photo-checkin.repository'
import type { TrayChangeRepository } from './aligner-tray-change.repository'
import type { TreatmentRepository } from './aligner-treatment.repository'

/**
 * Everything the screens show. Photo addresses are not part of it: they are signed only when a
 * screen that shows photos opens (`getPhotoUrls`), so opening Today never waits on storage.
 */
export type AlignerOverview = {
  treatment: Treatment | null
  breaks: OutBreak[]
  /** Every tray change, oldest first, so past days show the tray worn then. */
  trayChanges: TrayChange[]
  /** Newest first. */
  checkins: PhotoCheckin[]
}

type OverviewDeps = {
  outBreaks: OutBreakRepository
  checkins: PhotoCheckinRepository
  trayChanges: TrayChangeRepository
}

type GetOverviewDeps = OverviewDeps & { treatments: TreatmentRepository }

export const EMPTY_OVERVIEW: AlignerOverview = {
  treatment: null,
  breaks: [],
  trayChanges: [],
  checkins: [],
}

/** Gathers one treatment's breaks, tray changes and photo check-ins (newest first). */
export const overviewOf =
  ({ outBreaks, checkins, trayChanges }: OverviewDeps) =>
  async (treatment: Treatment): Promise<AlignerOverview> => {
    const [breaks, found, changes] = await Promise.all([
      outBreaks.listForTreatment(treatment.id),
      checkins.listForTreatment(treatment.id),
      trayChanges.listForTreatment(treatment.id),
    ])
    const sorted = found.toSorted((a, b) => b.takenOn.localeCompare(a.takenOn))
    return { treatment, breaks, trayChanges: changes, checkins: sorted }
  }

/** Reads the wearer's treatment with its breaks and photo check-ins. */
export const getOverview =
  ({ treatments, ...deps }: GetOverviewDeps) =>
  async (): Promise<AlignerOverview> => {
    const treatment = await treatments.findCurrent()
    return treatment ? overviewOf(deps)(treatment) : EMPTY_OVERVIEW
  }
