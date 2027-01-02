import { createSupabasePhotoBucket } from '@/lib/photo/photo-bucket.supabase-repository'
import { decidePlaces } from '../application/pins-decide-places.use-case'
import { editPlace } from '../application/pins-edit-place.use-case'
import { getOverview } from '../application/pins-get-overview.use-case'
import {
  createMemoryPinsRepositories,
  type PinsSeed,
} from '../application/pins-repositories.memory-repository'
import type { PinsRepositories } from '../application/pins-repositories.repository'
import { savePlaceDraft } from '../application/pins-save-place-draft.use-case'
import { saveSettings } from '../application/pins-save-settings.use-case'
import { addOwnPhoto, addStill, chooseCover, getStills } from '../application/pins-stills.use-case'
import type { Clock, NewId, PinsServices } from '../application/pins.ports'
import { createSampleMedia } from '../infrastructure/pins-media.mocks'
import {
  createSupabasePlaceRepository,
  createSupabaseRowRepository,
  type PinsSupabaseContext,
} from '../infrastructure/pins-row.supabase-repository'
import {
  LINK_ROWS,
  PLAN_ROWS,
  RATING_ROWS,
  SETTINGS_ROWS,
  STILL_ROWS,
  VISIT_PHOTO_ROWS,
  VISIT_ROWS,
  WANT_ROWS,
} from '../infrastructure/pins.mappers'
import { createPinsMocks, MOCK_PERSON_ID } from '../infrastructure/pins.mocks'

export type { DecideInput, Decided } from '../application/pins-decide-places.use-case'
export type { EditPlaceInput } from '../application/pins-edit-place.use-case'
export type { PinsOverview } from '../application/pins-get-overview.use-case'
export type { ChooseCoverInput, OwnPhotoInput } from '../application/pins-stills.use-case'
export { MOCK_OTHER_ID, MOCK_OTHER_NAME, MOCK_PERSON_ID } from '../infrastructure/pins.mocks'

/** The private bucket photos are kept in (01-architecture, Storage). */
export const PINS_MEDIA_BUCKET = 'pins-media'

/** With no map service and no rates: what was typed is kept, and only SGD has a price tab. */
export const NO_SERVICES: PinsServices = {
  findAddress: async () => ({ ok: false, error: 'failed' }),
  toSgd: async () => null,
}

type PinsContainerOptions = {
  personId: string
  services?: PinsServices
  newId?: NewId
  now?: Clock
}

/** Composition root: every use case, on the same repositories. */
export const createPinsContainer = (
  repositories: PinsRepositories,
  {
    personId,
    services = NO_SERVICES,
    newId = () => crypto.randomUUID(),
    now = () => new Date(),
  }: PinsContainerOptions,
) => {
  const all = { ...repositories, ...services, personId, newId, now }
  return {
    getOverview: getOverview(all),
    savePlaceDraft: savePlaceDraft(all),
    addStill: addStill(all),
    addOwnPhoto: addOwnPhoto(all),
    chooseCover: chooseCover(all),
    getStills: getStills(all),
    decidePlaces: decidePlaces(all),
    editPlace: editPlace(all),
    saveSettings: saveSettings(all),
  }
}

export type PinsContainer = ReturnType<typeof createPinsContainer>

/** What the sample starts from: made-up places, or nothing. */
export type PinsMockStart = 'sample' | 'empty'

/**
 * The same use cases in memory, built in the browser. Used by the tests, and by the screens when
 * the app has no database set up (local work without Supabase settings).
 */
export const createMockPinsContainer = (start: PinsMockStart, now: Date) => {
  const seed: Partial<PinsSeed> = start === 'sample' ? createPinsMocks(now) : {}
  const paths = [...(seed.stills ?? []), ...(seed.visitPhotos ?? [])].map(({ path }) => path)
  return createPinsContainer(createMemoryPinsRepositories(seed, createSampleMedia(paths)), {
    personId: MOCK_PERSON_ID,
  })
}

/** The signed-in person's rows on Supabase. */
export const createSupabasePinsRepositories = (context: PinsSupabaseContext): PinsRepositories => ({
  places: createSupabasePlaceRepository(context),
  links: createSupabaseRowRepository(context, LINK_ROWS),
  stills: createSupabaseRowRepository(context, STILL_ROWS),
  plans: createSupabaseRowRepository(context, PLAN_ROWS),
  visits: createSupabaseRowRepository(context, VISIT_ROWS),
  visitPhotos: createSupabaseRowRepository(context, VISIT_PHOTO_ROWS),
  ratings: createSupabaseRowRepository(context, RATING_ROWS),
  wants: createSupabaseRowRepository(context, WANT_ROWS),
  settings: createSupabaseRowRepository(context, SETTINGS_ROWS),
  media: createSupabasePhotoBucket({
    client: context.client,
    bucket: PINS_MEDIA_BUCKET,
    householdId: context.householdId,
    owner: 'pins',
  }),
})

/** The use cases on Supabase, for the signed-in person. Built per request, on the server. */
export const createSupabasePinsContainer = (context: PinsSupabaseContext, services: PinsServices) =>
  createPinsContainer(createSupabasePinsRepositories(context), {
    personId: context.userId,
    services,
  })
