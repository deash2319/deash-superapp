import { overviewOf, type AlignerOverview } from './aligner-get-overview.use-case'
import type { OutBreakRepository } from './aligner-out-break.repository'
import type { PhotoCheckinRepository } from './aligner-photo-checkin.repository'
import type { PhotoRepository } from './aligner-photo.repository'
import type { SharedTreatmentRepository } from './aligner-shared-treatment.repository'
import type { TrayChangeRepository } from './aligner-tray-change.repository'

/** Another wearer's treatment as the screens show it, and whose it is. */
export type AlignerSharedOverview = {
  wearerName: string | null
  overview: AlignerOverview
}

type GetSharedOverviewDeps = {
  shared: SharedTreatmentRepository
  outBreaks: OutBreakRepository
  checkins: PhotoCheckinRepository
  photos: PhotoRepository
  trayChanges: TrayChangeRepository
}

/**
 * Reads another household member's treatment, with its breaks, tray changes and photo check-ins, so it can be
 * looked at. Only reads: nothing here can change it. Null when nobody else has a treatment.
 */
export const getSharedOverview =
  ({ shared, ...deps }: GetSharedOverviewDeps) =>
  async (): Promise<AlignerSharedOverview | null> => {
    const found = await shared.findShared()
    if (!found) return null
    return { wearerName: found.wearerName, overview: await overviewOf(deps)(found.treatment) }
  }
