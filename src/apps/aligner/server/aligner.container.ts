import { createMemoryOutBreakRepository } from '../application/aligner-out-break.memory-repository'
import { createMemoryPhotoCheckinRepository } from '../application/aligner-photo-checkin.memory-repository'
import { createMemoryPhotoRepository } from '../application/aligner-photo.memory-repository'
import { createMemoryPhotoComparisonRepository } from '../application/aligner-photo-comparison.memory-repository'
import { createMemorySharedTreatmentRepository } from '../application/aligner-shared-treatment.memory-repository'
import { createMemoryTrayChangeRepository } from '../application/aligner-tray-change.memory-repository'
import { createMemoryTreatmentRepository } from '../application/aligner-treatment.memory-repository'
import { changeTotalTrays } from '../application/aligner-change-total-trays.use-case'
import { compareCheckins, getComparison } from '../application/aligner-compare-checkins.use-case'
import { deleteCheckin } from '../application/aligner-delete-checkin.use-case'
import { deleteOutBreak } from '../application/aligner-delete-out-break.use-case'
import {
  EMPTY_OVERVIEW,
  getOverview,
  type AlignerOverview,
} from '../application/aligner-get-overview.use-case'
import { getPhotoUrls } from '../application/aligner-get-photo-urls.use-case'
import {
  getSharedOverview,
  type AlignerSharedOverview,
} from '../application/aligner-get-shared-overview.use-case'
import { keepTrayLonger } from '../application/aligner-keep-tray-longer.use-case'
import type { OutBreakRepository } from '../application/aligner-out-break.repository'
import type { PhotoCheckinRepository } from '../application/aligner-photo-checkin.repository'
import type { PhotoComparisonRepository } from '../application/aligner-photo-comparison.repository'
import type { PhotoRepository } from '../application/aligner-photo.repository'
import type { NewId, PhotoComparer } from '../application/aligner.ports'
import type { SharedTreatmentRepository } from '../application/aligner-shared-treatment.repository'
import { saveCheckin } from '../application/aligner-save-checkin.use-case'
import { saveOutBreak } from '../application/aligner-save-out-break.use-case'
import { startNextTray } from '../application/aligner-start-next-tray.use-case'
import { startTreatment } from '../application/aligner-start-treatment.use-case'
import { toggleAligners } from '../application/aligner-toggle-aligners.use-case'
import type { TrayChangeRepository } from '../application/aligner-tray-change.repository'
import type { TreatmentRepository } from '../application/aligner-treatment.repository'
import { updateTreatment } from '../application/aligner-update-treatment.use-case'
import type { AlignerDb } from '../infrastructure/aligner-household.supabase-repository'
import { createSupabaseOutBreakRepository } from '../infrastructure/aligner-out-break.supabase-repository'
import { createSupabasePhotoCheckinRepository } from '../infrastructure/aligner-photo-checkin.supabase-repository'
import { createSupabasePhotoRepository } from '../infrastructure/aligner-photo.supabase-repository'
import { createSupabasePhotoComparisonRepository } from '../infrastructure/aligner-photo-comparison.supabase-repository'
import { createSupabaseSharedTreatmentRepository } from '../infrastructure/aligner-shared-treatment.supabase-repository'
import { createSupabaseTrayChangeRepository } from '../infrastructure/aligner-tray-change.supabase-repository'
import { createSupabaseTreatmentRepository } from '../infrastructure/aligner-treatment.supabase-repository'
import {
  createAlignerMocks,
  createSharedAlignerMocks,
  MOCK_WEARER_ID,
  mockPhotoComparer,
} from '../infrastructure/aligner.mocks'

export type { AlignerOverview } from '../application/aligner-get-overview.use-case'
export {
  alignerChanges,
  PENDING_ID,
  type AlignerChange,
} from '../application/aligner-overview-changes'
export type { AlignerSharedOverview } from '../application/aligner-get-shared-overview.use-case'
export type { CheckinDraft } from '../application/aligner-save-checkin.use-case'
export type { ComparePair, CompareRequest } from '../application/aligner-compare-checkins.use-case'
export type { OutBreakEntry } from '../application/aligner-save-out-break.use-case'

/**
 * The first screen's data, read on the server in the layout (ADR-0015): your own treatment, and
 * someone else's in the household to view, or null when theirs could not be read.
 */
export type AlignerStart = { own: AlignerOverview; shared: AlignerSharedOverview | null }

export type AlignerRepositories = {
  treatments: TreatmentRepository
  outBreaks: OutBreakRepository
  checkins: PhotoCheckinRepository
  photos: PhotoRepository
  /** Every tray change, so past days show the tray worn then. */
  trayChanges: TrayChangeRepository
  /** Other wearers' treatments, which can be read but never changed. */
  shared: SharedTreatmentRepository
  /** Saved AI comparisons of two weeks' photos. */
  comparisons: PhotoComparisonRepository
}

type AlignerContainerOptions = {
  wearerId: string
  newId?: NewId
  /** Reads two weeks' photos; without one, comparing says the AI is unavailable. */
  comparer?: PhotoComparer
}

const noComparer: PhotoComparer = async () => ({ ok: false, error: 'ai-unavailable' })

/** Composition root: gives every use case the repositories it runs on. */
export const createAlignerContainer = (
  repositories: AlignerRepositories,
  { wearerId, newId = () => crypto.randomUUID(), comparer = noComparer }: AlignerContainerOptions,
) => {
  const { treatments, outBreaks, checkins, photos, trayChanges, shared, comparisons } = repositories
  return {
    getOverview: getOverview(repositories),
    getSharedOverview: getSharedOverview({ shared, outBreaks, checkins, trayChanges }),
    getPhotoUrls: getPhotoUrls({ photos }),
    startTreatment: startTreatment({ treatments, trayChanges, newId, wearerId }),
    updateTreatment: updateTreatment({ treatments }),
    toggleAligners: toggleAligners({ treatments, outBreaks, newId }),
    saveOutBreak: saveOutBreak({ treatments, outBreaks, newId }),
    deleteOutBreak: deleteOutBreak({ outBreaks }),
    keepTrayLonger: keepTrayLonger({ treatments }),
    startNextTray: startNextTray({ treatments, trayChanges, newId }),
    changeTotalTrays: changeTotalTrays({ treatments }),
    saveCheckin: saveCheckin({ treatments, checkins, photos, newId }),
    deleteCheckin: deleteCheckin({ checkins }),
    getComparison: getComparison({ checkins, comparisons }),
    compareCheckins: compareCheckins({ checkins, photos, comparisons, comparer, newId }),
  }
}

export type AlignerContainer = ReturnType<typeof createAlignerContainer>

/**
 * What the mock phase starts from: the sample treatment, nothing so setup shows, no treatment
 * of your own but someone else's sample to look at, or both your own and theirs.
 */
export type AlignerMockStart = 'sample' | 'empty' | 'shared' | 'both'

/** An overview to start from, with the pictures its photo paths point to, if it has any. */
type Seed = AlignerOverview & { photoUrls?: Readonly<Record<string, string>> }

type SharedSeed = { wearerName: string | null; overview: Seed }

const fromSeed = (own: Seed, other: SharedSeed | null = null) => {
  const others: Seed = other?.overview ?? EMPTY_OVERVIEW
  const shared = other?.overview.treatment
    ? { treatment: other.overview.treatment, wearerName: other.wearerName }
    : null
  return createAlignerContainer(
    {
      treatments: createMemoryTreatmentRepository(own.treatment ? [own.treatment] : []),
      outBreaks: createMemoryOutBreakRepository([...own.breaks, ...others.breaks]),
      checkins: createMemoryPhotoCheckinRepository([...own.checkins, ...others.checkins]),
      trayChanges: createMemoryTrayChangeRepository([...own.trayChanges, ...others.trayChanges]),
      photos: createMemoryPhotoRepository({
        seed: { ...own.photoUrls, ...others.photoUrls },
        toUrl: (photo) => URL.createObjectURL(photo),
      }),
      shared: createMemorySharedTreatmentRepository(shared),
      comparisons: createMemoryPhotoComparisonRepository(),
    },
    { wearerId: MOCK_WEARER_ID, comparer: mockPhotoComparer },
  )
}

/**
 * The real thing: the same use cases on the Supabase repositories, built on the server for one
 * request, acting as the signed-in person so row-level security decides what they can touch.
 * The comparer is passed in so this file stays free of server-only code (the mocks use it too).
 */
export const createSupabaseAlignerContainer = (db: AlignerDb, comparer?: PhotoComparer) =>
  createAlignerContainer(
    {
      treatments: createSupabaseTreatmentRepository(db),
      outBreaks: createSupabaseOutBreakRepository(db),
      checkins: createSupabasePhotoCheckinRepository(db),
      photos: createSupabasePhotoRepository(db),
      trayChanges: createSupabaseTrayChangeRepository(db),
      shared: createSupabaseSharedTreatmentRepository(db),
      comparisons: createSupabasePhotoComparisonRepository(db),
    },
    { wearerId: db.userId, comparer },
  )

/**
 * The same use cases on memory repositories, built in the browser from the sample data. Tests
 * use it, so the screens can be checked without a database (ADR-0007).
 */
export const createMockAlignerContainer = (start: AlignerMockStart, now: Date) => {
  if (start === 'shared') return fromSeed(EMPTY_OVERVIEW, createSharedAlignerMocks(now))
  if (start === 'both') return fromSeed(createAlignerMocks(now), createSharedAlignerMocks(now))
  return fromSeed(start === 'sample' ? createAlignerMocks(now) : EMPTY_OVERVIEW)
}
