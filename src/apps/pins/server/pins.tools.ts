import 'server-only'
import { z } from 'zod'
import {
  defineTool,
  type ConnectorTool,
  type ConnectorViewer,
} from '@/lib/connector/connector.types'
import { findPlaces } from '../application/pins-find-places.use-case'
import { keepUpload, openUploads } from '../application/pins-stills.use-case'
import { countryName } from '../domain/pins-country.entity'
import { editOf, placeDraftSchema, type Place } from '../domain/pins-place.entity'
import { priceLabel } from '../domain/pins-price.entity'
import { MAX_STILLS, type PinsError } from '../domain/pins.constants'
import { createSupabaseUploads } from '../infrastructure/pins-uploads.supabase-repository'
import {
  createSupabasePinsContainer,
  createSupabasePinsRepositories,
  PINS_MEDIA_BUCKET,
} from './pins.container'
import { pinsServices } from './pins.services'

const open = (viewer: ConnectorViewer) => {
  const rows = createSupabasePinsRepositories(viewer)
  const uploads = createSupabaseUploads(viewer, PINS_MEDIA_BUCKET)
  const all = { ...rows, uploads, newId: () => crypto.randomUUID(), now: () => new Date() }
  return {
    ...createSupabasePinsContainer(viewer, pinsServices),
    findPlaces: findPlaces(rows),
    openUploads: openUploads(all),
    keepUpload: keepUpload(all),
  }
}

const REASONS: Record<PinsError | 'not-uploaded', string> = {
  'invalid-input': 'That does not fit. Check the fields and try again.',
  'not-found': 'There is no such place. Use find_place to get its id.',
  'changed-meanwhile': 'Someone changed this place just now. Use find_place, then try again.',
  'not-uploaded': 'No photo has arrived at that path. Send it to its upload_url first.',
  'signed-out': 'The connection has run out. Ask the person to connect again.',
  'no-household': 'This account has no household.',
  failed: 'Something went wrong on our side. Try once more.',
}
const refuse = (error: keyof typeof REASONS) => ({ ok: false as const, message: REASONS[error] })

/** A place as Claude needs it to answer: short, with the area and price the app worked out. */
const brief = (place: Place) => ({
  id: place.id,
  name: place.name,
  status: place.status,
  section: place.section,
  kind: place.kind,
  area: place.area,
  city: place.city,
  country: countryName(place.country),
  address: place.address,
  price: priceLabel(place),
  unsure: place.unsure,
  closure: place.closure,
})

const findPlace = defineTool({
  name: 'find_place',
  title: 'Find a saved place',
  description:
    'Looks for a place in Places by part of its name, or by the link of a post. Use it before saving, and to get the id of a place to change. Status is waiting, approved or rejected.',
  input: z.strictObject({
    query: z.string().trim().min(1).max(500).describe('A name, or a link to a post'),
  }),
  isReadOnly: true,
  run: async ({ query }, viewer) => ({
    ok: true,
    value: { places: (await open(viewer).findPlaces(query)).map(brief) },
  }),
})

const savePlace = defineTool({
  name: 'save_place',
  title: 'Save a place',
  description: `Saves one place from a post, to wait for approval in the app. One call for each place: two outlets are two places. Fill in every field, null where you don't know, and list each guess in unsure. The answer's outcome is "waiting", "already-saved" (nothing added but the link) or "sent-back" (it was rejected before and waits again). It also has ${MAX_STILLS} upload addresses for stills: PUT a JPEG to upload_url, then call add_still with its path. They work for two hours.`,
  input: placeDraftSchema,
  isReadOnly: false,
  run: async (draft, viewer) => {
    const app = open(viewer)
    const saved = await app.savePlaceDraft(draft)
    if (!saved.ok) {
      return { ok: false, message: `Not saved. Fix these: ${saved.error.problems.join('; ')}` }
    }
    const { place, outcome } = saved.value
    const needsStills = outcome !== 'already-saved' || place.status === 'waiting'
    const slots = needsStills ? await app.openUploads() : []
    return {
      ok: true,
      value: {
        outcome,
        place: brief(place),
        uploads: slots.map(({ path, uploadUrl }, index) => ({
          position: index + 1,
          path,
          upload_url: uploadUrl,
        })),
      },
    }
  },
})

const addStill = defineTool({
  name: 'add_still',
  title: 'Add a still',
  description: `Adds a still from the video to a waiting place, up to ${MAX_STILLS}, best first. Either give the path you sent the photo to, or, when uploading is not possible, the photo itself as base64 in content: a JPEG file of at most 45 KB. Sending the same position again replaces it.`,
  input: z.strictObject({
    place_id: z.uuid(),
    position: z.number().int().min(1).max(MAX_STILLS),
    path: z.string().max(100).nullable().describe('From save_place, after uploading'),
    content: z.string().max(65_536).nullable().describe('Or the JPEG as base64, no data: prefix'),
  }),
  isReadOnly: false,
  run: async ({ place_id: placeId, position, path, content }, viewer) => {
    const app = open(viewer)
    if ((path === null) === (content === null)) {
      return { ok: false, message: 'Give path or content, one of them.' }
    }
    const kept =
      path !== null
        ? await app.keepUpload({ placeId, position, path })
        : await app.addStill({
            placeId,
            position,
            photo: { mimeType: 'image/jpeg', base64: content ?? '' },
          })
    return kept.ok ? { ok: true, value: { kept: true, position } } : refuse(kept.error)
  },
})

const { link, googlePlaceId, ...editable } = placeDraftSchema.shape
void link
void googlePlaceId

const updatePlace = defineTool({
  name: 'update_place',
  title: 'Correct a place',
  description:
    'Corrects a place, when the person asks. Give its id and only the fields to change. It cannot approve, reject or delete; that is done in the app.',
  input: z.strictObject({ place_id: z.uuid(), ...z.strictObject(editable).partial().shape }),
  isReadOnly: false,
  run: async ({ place_id: id, ...change }, viewer) => {
    const app = open(viewer)
    const { places } = await app.getOverview()
    const place = places.find((other) => other.id === id)
    if (!place) return refuse('not-found')
    const saved = await app.editPlace({
      id,
      version: place.version,
      edit: { ...editOf(place), ...change },
    })
    return saved.ok ? { ok: true, value: { place: brief(saved.value) } } : refuse(saved.error)
  },
})

/** What Claude can do in Places (ADR-0035). None deletes, and none approves. */
export const pinsTools: readonly ConnectorTool[] = [findPlace, savePlace, addStill, updatePlace]
