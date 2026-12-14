import { z } from 'zod'
import {
  DIETARY_LABELS,
  DIETARY_NEEDS,
  NAME_MAX_LENGTH,
  NOTES_MAX_LENGTH,
  RSVPS,
  type DietaryNeed,
  type Rsvp,
} from './wedding.constants'

/**
 * A person, couple or family on the list (ADR-0011). Church and dinner both off means on the
 * list but not invited. RSVP and dietary needs are decided once for everyone on the invite.
 */
export type Invite = {
  id: string
  name: string
  attendsChurch: boolean
  attendsDinner: boolean
  rsvp: Rsvp
  dietary: DietaryNeed[]
  dietaryOther: string | null
  notes: string | null
}

/** One person on an invite, and the dinner table they sit at. Counts and seats are guests. */
export type Guest = {
  id: string
  inviteId: string
  name: string
  /** Order on the invite: the first guest is the main name. */
  position: number
  tableId: string | null
  /** When they were seated, so lowering a table's seats unseats the latest first. */
  seatedAt: Date | null
}

const name = z
  .string()
  .trim()
  .min(1, 'Add a name.')
  .max(NAME_MAX_LENGTH, `Keep it under ${NAME_MAX_LENGTH} letters.`)

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Keep it under ${max} letters.`)
    .nullable()
    .transform((value) => (value ? value : null))

/**
 * What the Add guest form sends: the invite, and the name of each person on it in order.
 * The invite's own name defaults to the first person's.
 */
export const inviteDraftSchema = z.object({
  name,
  attendsChurch: z.boolean(),
  attendsDinner: z.boolean(),
  rsvp: z.enum(RSVPS),
  dietary: z.array(z.enum(DIETARY_NEEDS)).transform((needs) => [...new Set(needs)]),
  dietaryOther: optionalText(NAME_MAX_LENGTH),
  notes: optionalText(NOTES_MAX_LENGTH),
  guestNames: z.array(name).min(1, 'Add at least one person.'),
})
export type InviteDraft = z.input<typeof inviteDraftSchema>

/** On the list but not invited to either part. */
export const isNotInviting = (invite: Invite) => !invite.attendsChurch && !invite.attendsDinner

/** Its people can be given a dinner seat: invited to dinner and not a No. */
export const isSeatable = (invite: Invite) => invite.attendsDinner && invite.rsvp !== 'no'

/** The guest list's filter chips. */
export const GUEST_FILTERS = ['all', 'church', 'dinner', 'not-inviting'] as const
export type GuestFilter = (typeof GUEST_FILTERS)[number]

export const GUEST_FILTER_LABELS: Record<GuestFilter, string> = {
  all: 'All',
  church: 'Church',
  dinner: 'Dinner',
  'not-inviting': 'Not inviting',
}

export const matchesFilter = (invite: Invite, filter: GuestFilter) => {
  if (filter === 'church') return invite.attendsChurch
  if (filter === 'dinner') return invite.attendsDinner
  if (filter === 'not-inviting') return isNotInviting(invite)
  return true
}

/** An invite's guests in their order on it. */
export const guestsOf = (inviteId: string, guests: readonly Guest[]) =>
  guests.filter((guest) => guest.inviteId === inviteId).sort((a, b) => a.position - b.position)

/** "Vegetarian · No peanuts · Shellfish", or null with none. */
export const dietaryText = (invite: Pick<Invite, 'dietary' | 'dietaryOther'>) => {
  const needs = [
    ...invite.dietary.map((need) => DIETARY_LABELS[need]),
    ...(invite.dietaryOther ? [invite.dietaryOther] : []),
  ]
  return needs.length > 0 ? needs.join(' · ') : null
}
