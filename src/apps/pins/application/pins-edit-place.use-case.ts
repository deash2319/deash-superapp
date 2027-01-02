import { z } from 'zod'
import type { Result } from '@/lib/result'
import { HOME_COUNTRY } from '../domain/pins-country.entity'
import { placeEditSchema, type Place } from '../domain/pins-place.entity'
import type { PinsError } from '../domain/pins.constants'
import { locate, markUnsure, settleArea, settlePrice } from './pins-place-facts'
import type { PinsRepositories } from './pins-repositories.repository'
import type { Clock, PinsServices } from './pins.ports'

const editSchema = z.strictObject({
  id: z.uuid(),
  version: z.string().min(1),
  edit: placeEditSchema,
})
export type EditPlaceInput = z.input<typeof editSchema>

type EditPlaceDeps = Pick<PinsRepositories, 'places'> & PinsServices & { now: Clock }

/**
 * Saves what a person corrected. A new address is looked up again and its area worked out again,
 * unless they picked the area themselves. Refused when the other person changed the place first.
 */
export const editPlace =
  ({ places, findAddress, toSgd, now }: EditPlaceDeps) =>
  async (input: EditPlaceInput): Promise<Result<Place, PinsError>> => {
    const parsed = editSchema.safeParse(input)
    if (!parsed.success) return { ok: false, error: 'invalid-input' }
    const { id, version } = parsed.data
    const { price, ...edit } = parsed.data.edit
    const place = await places.findById(id)
    if (!place) return { ok: false, error: 'not-found' }
    if (place.version !== version) return { ok: false, error: 'changed-meanwhile' }

    const hasMoved =
      edit.address !== place.address ||
      edit.postalCode !== place.postalCode ||
      edit.city !== place.city ||
      edit.country !== place.country
    const spot =
      hasMoved || place.latitude === null
        ? await locate({ findAddress })(edit)
        : { latitude: place.latitude, longitude: place.longitude }
    const moved = { ...place, ...edit, ...spot }
    const hasPickedArea = edit.area !== null && edit.area !== place.area
    // At home the map decides, and a person may overrule it; abroad it is always what was said.
    const isSettledByMap = edit.country === HOME_COUNTRY && !hasPickedArea && hasMoved
    const settled = isSettledByMap
      ? settleArea(moved, edit.area, [])
      : { area: edit.area, isUnsure: edit.area === null }

    const isSameHours = JSON.stringify(edit.hours) === JSON.stringify(place.hours)
    const saved = await places.saveIfSame({
      ...moved,
      ...(await settlePrice({ toSgd })(price)),
      area: settled.area,
      unsure: markUnsure(edit.unsure, {
        ...(settled.isUnsure && { area: true }),
        ...(hasMoved && { address: moved.latitude === null }),
      }),
      hoursCheckedOn: isSameHours ? place.hoursCheckedOn : now().toISOString().slice(0, 10),
    })
    return saved ? { ok: true, value: saved } : { ok: false, error: 'changed-meanwhile' }
  }
