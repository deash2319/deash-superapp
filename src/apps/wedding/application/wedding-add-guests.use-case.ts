import { z } from 'zod'
import type { Result } from '@/lib/result'
import { DINNER_PLANS, NAME_MAX_LENGTH, SIDES } from '../domain/wedding.constants'
import type { DinnerPlan, Side, WeddingError } from '../domain/wedding.constants'
import { withDinnerPlan } from '../domain/wedding-dinner.entity'
import { NEW_GUEST_FIELDS, type Guest, type Invite } from '../domain/wedding-invite.entity'
import type { NewId } from './wedding.ports'
import type { WeddingRepositories } from './wedding-repositories.repository'

/** Quick add: several names at once, all on one side, in one group (or none), with one plan. */
export type AddGuestsInput = {
  names: string[]
  side: Side
  categoryId: string | null
  plan: DinnerPlan
}

const inputSchema = z.object({
  names: z.array(z.string().trim().min(1).max(NAME_MAX_LENGTH)).min(1).max(300),
  side: z.enum(SIDES),
  categoryId: z.string().min(1).nullable(),
  plan: z.enum(DINNER_PLANS),
})

/**
 * Adds each name as a person on their own (a group of one), invited to the church, with the
 * plan given for dinner. Couples and families are made, or joined up, on the Guests form.
 * Answers the people added.
 */
export const addGuests =
  ({
    invites,
    guests,
    categories,
    guestCategories,
    newId,
  }: Pick<WeddingRepositories, 'invites' | 'guests' | 'categories' | 'guestCategories'> & {
    newId: NewId
  }) =>
  async (input: AddGuestsInput): Promise<Result<Guest[], WeddingError>> => {
    const parsed = inputSchema.safeParse(input)
    if (!parsed.success) return { ok: false, error: 'invalid-input' }
    const { names, side, categoryId, plan } = parsed.data
    if (categoryId && !(await categories.findById(categoryId)))
      return { ok: false, error: 'not-found' }

    const added = names.map((name) => {
      const invite: Invite = { id: newId(), name, notes: null }
      const guest: Guest = withDinnerPlan(
        {
          ...NEW_GUEST_FIELDS,
          dietary: [],
          id: newId(),
          inviteId: invite.id,
          name,
          position: 0,
          side,
        },
        plan,
      )
      return { invite, guest }
    })
    // Groups first: a person's row points at theirs.
    await Promise.all(added.map(({ invite }) => invites.save(invite)))
    await Promise.all(added.map(({ guest }) => guests.save(guest)))
    if (categoryId)
      await Promise.all(
        added.map(({ guest }) =>
          guestCategories.save({ id: newId(), guestId: guest.id, categoryId }),
        ),
      )
    return { ok: true, value: added.map(({ guest }) => guest) }
  }
