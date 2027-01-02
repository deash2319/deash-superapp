import type { Result } from '@/lib/result'
import { readLink } from '../domain/pins-link.entity'
import { placeDraftSchema, type Place } from '../domain/pins-place.entity'
import { isSamePlace } from '../domain/pins-same-place.entity'
import { locate, markUnsure, settleArea, settlePrice } from './pins-place-facts'
import type { PinsRepositories } from './pins-repositories.repository'
import type { Clock, NewId, PinsServices } from './pins.ports'

/** What is wrong with a draft, field by field, in words Claude can act on. */
export type DraftProblem = { error: 'invalid-input'; problems: string[] }

export type SavedDraft = {
  place: Place
  /** `sent-back` is one we rejected before: it waits again, as it was sent again on purpose. */
  outcome: 'waiting' | 'already-saved' | 'sent-back'
}

type SavePlaceDraftDeps = Pick<PinsRepositories, 'places' | 'links'> &
  PinsServices & { newId: NewId; now: Clock; personId: string }

/**
 * Saves a place Claude read from a post, to wait for one of us. Where it is, its area and its
 * price in SGD are worked out here and not taken from the draft. A place we already have is not
 * added again: the post is added to it.
 */
export const savePlaceDraft =
  ({ places, links, findAddress, toSgd, newId, now, personId }: SavePlaceDraftDeps) =>
  async (input: unknown): Promise<Result<SavedDraft, DraftProblem>> => {
    const parsed = placeDraftSchema.safeParse(input)
    if (!parsed.success) {
      const problems = parsed.error.issues.map(
        (issue) => `${issue.path.join('.') || 'place'}: ${issue.message}`,
      )
      return { ok: false, error: { error: 'invalid-input', problems } }
    }
    const { link, price, googlePlaceId, ...fields } = parsed.data
    const post = readLink(link.url)
    if (!post) {
      const problems = ['link.url: must be an https address']
      return { ok: false, error: { error: 'invalid-input', problems } }
    }

    const known = await places.list()
    const spot = await locate({ findAddress })(fields)
    const candidate = { ...fields, ...spot, googlePlaceId }

    const addLink = async (placeId: string) => {
      const has = (await links.list()).some(
        (other) =>
          other.placeId === placeId &&
          other.platform === post.platform &&
          other.externalId === post.externalId,
      )
      if (has) return
      await links.save({
        id: newId(),
        placeId,
        ...post,
        postedBy: link.postedBy,
        postedOn: link.postedOn,
      })
    }

    const existing = known.find((place) => isSamePlace(place, candidate))
    if (existing) {
      await addLink(existing.id)
      if (existing.status !== 'rejected') {
        return { ok: true, value: { place: existing, outcome: 'already-saved' } }
      }
      const waiting = { ...existing, status: 'waiting' as const, decidedBy: null, decidedAt: null }
      const place = await places.save(waiting)
      return { ok: true, value: { place, outcome: 'sent-back' } }
    }

    const { area, isUnsure } = settleArea(candidate, fields.area, known)
    const priced = await settlePrice({ toSgd })(price)
    const today = now().toISOString()
    const place = await places.save({
      ...candidate,
      ...priced,
      id: newId(),
      status: 'waiting',
      area,
      // What the app could not settle is a guess too, whatever Claude thought of it.
      unsure: markUnsure(fields.unsure, {
        ...(isUnsure && { area: true }),
        ...(spot.latitude === null && { address: true }),
        ...((!price || priced.priceSgdCents === null) && { price: true }),
      }),
      hoursCheckedOn: fields.hours ? today.slice(0, 10) : null,
      closure: 'open',
      closureCheckedOn: null,
      coverStillId: null,
      decidedBy: null,
      decidedAt: null,
      addedBy: personId,
      addedAt: today,
      version: '',
    })
    await addLink(place.id)
    return { ok: true, value: { place, outcome: 'waiting' } }
  }
