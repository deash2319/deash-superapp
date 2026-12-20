import type { Result } from '@/lib/result'
import type { WeddingError } from '../domain/wedding.constants'
import {
  NEW_GUEST_FIELDS,
  guestsOf,
  inviteDraftSchema,
  isSeatable,
  type Guest,
  type Invite,
  type InviteDraft,
} from '../domain/wedding-invite.entity'
import { withConsistentPlan } from '../domain/wedding-dinner.entity'
import type { NewId } from './wedding.ports'
import type { WeddingRepositories } from './wedding-repositories.repository'

type InviteDeps = Pick<WeddingRepositories, 'invites' | 'guests'> & { newId: NewId }

/** A group to save: `id` null adds it, an id changes that group. */
export type InviteInput = { id: string | null; draft: InviteDraft }

/**
 * Adds or changes a group and the people in it. People line up with the guests already there by
 * order, so a renamed person keeps their seat, code and phone; people taken off are deleted. A
 * person no longer coming to dinner, or who says No, loses their seat. A changed answer drops the
 * check-back month unless it is still a maybe.
 */
export const saveInvite =
  ({ invites, guests, newId }: InviteDeps) =>
  async ({ id, draft }: InviteInput): Promise<Result<Invite, WeddingError>> => {
    const parsed = inviteDraftSchema.safeParse(draft)
    if (!parsed.success) return { ok: false, error: 'invalid-input' }
    const existing = id ? await invites.findById(id) : null
    if (id && !existing) return { ok: false, error: 'not-found' }

    const { people, dietary, dietaryOther, ...fields } = parsed.data
    const invite: Invite = { ...fields, id: existing?.id ?? newId() }
    await invites.save(invite)

    const current = guestsOf(invite.id, await guests.list())
    await Promise.all(
      people.map((person, position) => {
        const before = current[position]
        const base: Guest = before ?? {
          ...NEW_GUEST_FIELDS,
          id: newId(),
          inviteId: invite.id,
          name: person.name,
          position,
          dietary: [],
        }
        // A dinner maybe stays a maybe until they're moved in (ADR-0019).
        const guest: Guest = withConsistentPlan({
          ...base,
          ...person,
          position,
          dietary,
          dietaryOther,
          checkBackOn: person.rsvp === 'maybe' ? base.checkBackOn : null,
        })
        return guests.save(isSeatable(guest) ? guest : { ...guest, tableId: null, seatedAt: null })
      }),
    )
    await Promise.all(current.slice(people.length).map((guest) => guests.softDelete(guest.id)))
    return { ok: true, value: invite }
  }

/** Takes an invite off the list with everyone on it; rows are only marked deleted. */
export const deleteInvite =
  ({ invites, guests }: Omit<InviteDeps, 'newId'>) =>
  async (id: string): Promise<Result<void, WeddingError>> => {
    if (!(await invites.findById(id))) return { ok: false, error: 'not-found' }
    const theirs = guestsOf(id, await guests.list())
    await Promise.all(theirs.map((guest) => guests.softDelete(guest.id)))
    await invites.softDelete(id)
    return { ok: true, value: undefined }
  }
