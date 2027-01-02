'use server'

import { z } from 'zod'
import type { Result } from '@/lib/result'
import type { DecideInput, Decided } from '../application/pins-decide-places.use-case'
import type { EditPlaceInput } from '../application/pins-edit-place.use-case'
import type { PinsOverview } from '../application/pins-get-overview.use-case'
import type { ChooseCoverInput, OwnPhotoInput } from '../application/pins-stills.use-case'
import type { Place } from '../domain/pins-place.entity'
import type { PersonSettings, SettingsChange } from '../domain/pins-settings.entity'
import type { ShownStill, Still } from '../domain/pins-still.entity'
import type { PinsError } from '../domain/pins.constants'
import type { PinsContainer } from './pins.container'
import { openPins } from './pins.queries'

/** Runs one use case for whoever is signed in. Each use case checks its own input with zod. */
const withPins = async <T>(
  run: (app: PinsContainer) => Promise<Result<T, PinsError>>,
): Promise<Result<T, PinsError>> => {
  const app = await openPins()
  return app.ok ? run(app.value) : app
}

export const getPinsOverviewAction = async (): Promise<Result<PinsOverview, PinsError>> =>
  withPins(async (app) => ({ ok: true, value: await app.getOverview() }))

export const decidePlacesAction = async (input: DecideInput): Promise<Result<Decided, PinsError>> =>
  withPins((app) => app.decidePlaces(input))

export const editPlaceAction = async (input: EditPlaceInput): Promise<Result<Place, PinsError>> =>
  withPins((app) => app.editPlace(input))

export const chooseCoverAction = async (
  input: ChooseCoverInput,
): Promise<Result<Place, PinsError>> => withPins((app) => app.chooseCover(input))

export const addOwnPhotoAction = async (
  input: OwnPhotoInput,
): Promise<Result<{ still: Still; place: Place }, PinsError>> =>
  withPins((app) => app.addOwnPhoto(input))

export const getStillsAction = async (placeId: string): Promise<Result<ShownStill[], PinsError>> =>
  z.uuid().safeParse(placeId).success
    ? withPins(async (app) => ({ ok: true, value: await app.getStills(placeId) }))
    : { ok: false, error: 'invalid-input' }

export const saveSettingsAction = async (
  change: SettingsChange,
): Promise<Result<PersonSettings, PinsError>> => withPins((app) => app.saveSettings(change))
