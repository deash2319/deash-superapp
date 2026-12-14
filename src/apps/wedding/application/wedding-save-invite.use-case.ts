import type { Result } from '@/lib/result'
import type { WeddingError } from '../domain/wedding.constants'
import {
  guestsOf,
  inviteDraftSchema,
  isSeatable,
  type Guest,
  type Invite,
  type InviteDraft,
} from '../domain/wedding-invite.entity'
import type { NewId } from './wedding.ports'
import type { WeddingRepositories } from './wedding-repositories.repository'

type InviteDeps = Pick<WeddingRepositories, 'invites' | 'guests'> & { newId: NewId }

/** An invite to save: `id` null adds it, an id changes that invite. */
export type InviteInput = { id: string | null; draft: InviteDraft }

/**
 * Adds or changes an invite and the people on it. Names line up with the guests already there
 * by order, so a renamed person keeps their seat; people taken off are deleted. When the invite
 * is no longer coming to dinner, or says No, its people lose their seats.
 */
export const saveInvite =
  ({ invites, guests, newId }: InviteDeps) =>
  async ({ id, draft }: InviteInput): Promise<Result<Invite, WeddingError>> => {
    const parsed = inviteDraftSchema.safeParse(draft)
    if (!parsed.success) return { ok: false, error: 'invalid-input' }
    const existing = id ? await invites.findById(id) : null
    if (id && !existing) return { ok: false, error: 'not-found' }

    const { guestNames, ...fields } = parsed.data
    const invite: Invite = { ...fields, id: existing?.id ?? newId() }
    await invites.save(invite)

    const current = guestsOf(invite.id, await guests.list())
    const seatable = isSeatable(invite)
    await Promise.all(
      guestNames.map((name, position) => {
        const before = current[position]
        const guest: Guest = before
          ? { ...before, name, position }
          : { id: newId(), inviteId: invite.id, name, position, tableId: null, seatedAt: null }
        return guests.save(seatable ? guest : { ...guest, tableId: null, seatedAt: null })
      }),
    )
    await Promise.all(current.slice(guestNames.length).map((guest) => guests.softDelete(guest.id)))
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
