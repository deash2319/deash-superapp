import { z } from 'zod'
import type { Result } from '@/lib/result'
import { DINNER_PLANS, NAME_MAX_LENGTH, NOTES_MAX_LENGTH, SIDES } from '../domain/wedding.constants'
import type { DinnerPlan, Side, WeddingError } from '../domain/wedding.constants'
import { dinnerPlanOf, withDinnerPlan } from '../domain/wedding-dinner.entity'
import { guestsOf, type Guest } from '../domain/wedding-invite.entity'
import type { NewId } from './wedding.ports'
import type { WeddingRepositories } from './wedding-repositories.repository'

const guestIdsSchema = z.array(z.string().min(1)).min(1).max(1000)

/** People to move, and where. */
export type DinnerPlanInput = { guestIds: string[]; plan: DinnerPlan }

/** The people found for these ids, or null when any of them is gone. */
const findAll = async (repository: WeddingRepositories['guests'], ids: readonly string[]) => {
  const wanted = new Set(ids)
  const found = (await repository.list()).filter((guest) => wanted.has(guest.id))
  return found.length === wanted.size ? found : null
}

/**
 * Moves people to dinner, maybe or church only (ADR-0019). Anyone moved out of dinner loses their
 * seat. Answers the number of people moved.
 */
export const setDinnerPlan =
  ({ guests }: Pick<WeddingRepositories, 'guests'>) =>
  async (input: DinnerPlanInput): Promise<Result<number, WeddingError>> => {
    const parsed = z
      .object({ guestIds: guestIdsSchema, plan: z.enum(DINNER_PLANS) })
      .safeParse(input)
    if (!parsed.success) return { ok: false, error: 'invalid-input' }
    const found = await findAll(guests, parsed.data.guestIds)
    if (!found) return { ok: false, error: 'not-found' }
    const moving = found.filter((guest) => dinnerPlanOf(guest) !== parsed.data.plan)
    await Promise.all(moving.map((guest) => guests.save(withDinnerPlan(guest, parsed.data.plan))))
    return { ok: true, value: moving.length }
  }

/** People to put on one side's list. */
export type GuestSideInput = { guestIds: string[]; side: Side }

/** Says whose list people are on: Deon's, Ash's or both. */
export const setGuestSide =
  ({ guests }: Pick<WeddingRepositories, 'guests'>) =>
  async (input: GuestSideInput): Promise<Result<number, WeddingError>> => {
    const parsed = z.object({ guestIds: guestIdsSchema, side: z.enum(SIDES) }).safeParse(input)
    if (!parsed.success) return { ok: false, error: 'invalid-input' }
    const found = await findAll(guests, parsed.data.guestIds)
    if (!found) return { ok: false, error: 'not-found' }
    const changing = found.filter((guest) => guest.side !== parsed.data.side)
    await Promise.all(changing.map((guest) => guests.save({ ...guest, side: parsed.data.side })))
    return { ok: true, value: changing.length }
  }

export type RenameGuestInput = { guestId: string; name: string }

/**
 * Renames a person, as when two people share a name. A group of one named after them is renamed
 * with them, so the Guests list shows the new name too.
 */
export const renameGuest =
  ({ invites, guests }: Pick<WeddingRepositories, 'invites' | 'guests'>) =>
  async (input: RenameGuestInput): Promise<Result<Guest, WeddingError>> => {
    const parsed = z
      .object({ guestId: z.string().min(1), name: z.string().trim().min(1).max(NAME_MAX_LENGTH) })
      .safeParse(input)
    if (!parsed.success) return { ok: false, error: 'invalid-input' }
    const guest = await guests.findById(parsed.data.guestId)
    if (!guest) return { ok: false, error: 'not-found' }
    const renamed = { ...guest, name: parsed.data.name }
    await guests.save(renamed)
    const invite = await invites.findById(guest.inviteId)
    const isAlone = guestsOf(guest.inviteId, await guests.list()).length === 1
    if (invite && isAlone && invite.name === guest.name)
      await invites.save({ ...invite, name: parsed.data.name })
    return { ok: true, value: renamed }
  }

/** Same person on both lists: keep one, remove the other. */
export type MergeGuestsInput = { keepId: string; removeId: string }

const PLAN_RANK: Record<DinnerPlan, number> = { out: 0, maybe: 1, in: 2 }

const joinNotes = (a: string | null, b: string | null) => {
  const joined = [a, b].filter(Boolean).join(' · ')
  return joined ? joined.slice(0, NOTES_MAX_LENGTH) : null
}

/**
 * Two rows that are the same person. The one kept takes the other's groups, becomes both sides'
 * guest when they came from different lists, and keeps the fuller dinner plan of the two (in over
 * maybe over church only). The other is soft-deleted with its group links, and its group too when
 * nobody is left in it; that group's notes move to the kept person's group.
 */
export const mergeGuests =
  ({
    invites,
    guests,
    guestCategories,
    newId,
  }: Pick<WeddingRepositories, 'invites' | 'guests' | 'guestCategories'> & { newId: NewId }) =>
  async (input: MergeGuestsInput): Promise<Result<Guest, WeddingError>> => {
    const parsed = z
      .object({ keepId: z.string().min(1), removeId: z.string().min(1) })
      .refine((value) => value.keepId !== value.removeId)
      .safeParse(input)
    if (!parsed.success) return { ok: false, error: 'invalid-input' }
    const [keep, remove] = await Promise.all([
      guests.findById(parsed.data.keepId),
      guests.findById(parsed.data.removeId),
    ])
    if (!keep || !remove) return { ok: false, error: 'not-found' }

    const plan =
      PLAN_RANK[dinnerPlanOf(remove)] > PLAN_RANK[dinnerPlanOf(keep)]
        ? dinnerPlanOf(remove)
        : dinnerPlanOf(keep)
    const side: Side = keep.side === remove.side ? keep.side : 'both'
    const kept =
      plan === dinnerPlanOf(keep) ? { ...keep, side } : { ...withDinnerPlan(keep, plan), side }
    await guests.save(kept)

    const links = await guestCategories.list()
    const keptIn = new Set(
      links.filter((link) => link.guestId === keep.id).map((l) => l.categoryId),
    )
    const theirs = links.filter((link) => link.guestId === remove.id)
    await Promise.all([
      ...theirs
        .filter((link) => !keptIn.has(link.categoryId))
        .map((link) =>
          guestCategories.save({ id: newId(), guestId: keep.id, categoryId: link.categoryId }),
        ),
      ...theirs.map((link) => guestCategories.softDelete(link.id)),
    ])

    await guests.softDelete(remove.id)
    if (guestsOf(remove.inviteId, await guests.list()).length === 0) {
      const [gone, home] = await Promise.all([
        invites.findById(remove.inviteId),
        invites.findById(keep.inviteId),
      ])
      if (gone?.notes && home && home.id !== gone.id)
        await invites.save({ ...home, notes: joinNotes(home.notes, gone.notes) })
      await invites.softDelete(remove.inviteId)
    }
    return { ok: true, value: kept }
  }
