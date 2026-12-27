import type { Result } from '@/lib/result'
import type { WeddingError } from '../domain/wedding.constants'
import {
  NEW_GUEST_FIELDS,
  guestsOf,
  inviteDraftSchema,
  isSeatable,
  withInvitedAnswers,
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
 * Adds or changes a group and the people in it. People are matched by their id, so each keeps
 * their own seat, code, phone and answers however the others change; only those named as removed
 * are deleted, and someone added on another phone meanwhile stays, after the rest. An answer is
 * changed only when the draft has one (a guest may have replied since the page was opened). A
 * person no longer coming to dinner, or who says No to dinner, loses their seat. Church and dinner
 * are answered apart (ADR-0020): each keeps its check-back month only while it is still a maybe,
 * and an answer to an event they're no longer invited to goes back to waiting.
 */
export const saveInvite =
  ({ invites, guests, newId }: InviteDeps) =>
  async ({ id, draft }: InviteInput): Promise<Result<Invite, WeddingError>> => {
    const parsed = inviteDraftSchema.safeParse(draft)
    if (!parsed.success) return { ok: false, error: 'invalid-input' }
    const existing = id ? await invites.findById(id) : null
    if (id && !existing) return { ok: false, error: 'not-found' }

    const { people, removedIds, dietary, dietaryOther, ...fields } = parsed.data
    const invite: Invite = { ...fields, id: existing?.id ?? newId() }
    const current = existing ? guestsOf(invite.id, await guests.list()) : []
    const byId = new Map(current.map((guest) => [guest.id, guest]))
    // Someone was taken off on another phone: say so before anything is changed.
    if (people.some((person) => person.id !== null && !byId.has(person.id)))
      return { ok: false, error: 'not-found' }
    await invites.save(invite)

    const saved = people.map(({ id: guestId, ...person }, position) => {
      const base: Guest = (guestId !== null && byId.get(guestId)) || {
        ...NEW_GUEST_FIELDS,
        id: newId(),
        inviteId: invite.id,
        name: person.name,
        position,
        dietary: [],
      }
      const { churchRsvp = base.churchRsvp, dinnerRsvp = base.dinnerRsvp } = person
      // A dinner maybe stays a maybe until they're moved in (ADR-0019).
      const guest: Guest = withInvitedAnswers(
        withConsistentPlan({
          ...base,
          ...person,
          churchRsvp,
          dinnerRsvp,
          position,
          dietary,
          dietaryOther,
          churchCheckBackOn: churchRsvp === 'maybe' ? base.churchCheckBackOn : null,
          dinnerCheckBackOn: dinnerRsvp === 'maybe' ? base.dinnerCheckBackOn : null,
        }),
      )
      return isSeatable(guest) ? guest : { ...guest, tableId: null, seatedAt: null }
    })
    const inDraft = new Set(saved.map((guest) => guest.id))
    const removed = current.filter(
      (guest) => removedIds.includes(guest.id) && !inDraft.has(guest.id),
    )
    // Only those whose place moved are saved, so nothing else about them can be put back.
    const others = current
      .filter((guest) => !inDraft.has(guest.id) && !removed.includes(guest))
      .map((guest, index) => ({ before: guest, position: saved.length + index }))
      .filter(({ before, position }) => before.position !== position)
      .map(({ before, position }) => ({ ...before, position }))
    await Promise.all([...saved, ...others].map((guest) => guests.save(guest)))
    await Promise.all(removed.map((guest) => guests.softDelete(guest.id)))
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
