import { z } from 'zod'
import type { DateKey } from './wedding-day.entity'
import {
  DIETARY_LABELS,
  DIETARY_NEEDS,
  NAME_MAX_LENGTH,
  NOTES_MAX_LENGTH,
  RSVPS,
  type DietaryNeed,
  type Rsvp,
  type Side,
} from './wedding.constants'

/**
 * A group on the list: a person, couple or family (ADR-0011). What each person is invited to and
 * how they answered belongs to the person (ADR-0011 amendment, ADR-0018); the group holds the
 * name and notes, and ties people together on the guest page.
 */
export type Invite = {
  id: string
  name: string
  notes: string | null
}

/** One person in a group: what they're invited to, how they answered, and their dinner seat. */
export type Guest = {
  id: string
  inviteId: string
  name: string
  /** Order in the group: the first guest is the main name. */
  position: number
  tableId: string | null
  /** When they were seated, so lowering a table's seats unseats the latest first. */
  seatedAt: Date | null
  attendsChurch: boolean
  attendsDinner: boolean
  /**
   * On the dinner shortlist but not invited to dinner yet (ADR-0019). Never true while
   * `attendsDinner` is; see `dinnerPlanOf`.
   */
  dinnerUndecided: boolean
  rsvp: Rsvp
  /** For a maybe: the month (its first day) they asked us to check back. */
  checkBackOn: DateKey | null
  dietary: DietaryNeed[]
  dietaryOther: string | null
  side: Side
  /** Their own code for the guest page, typed by us; null until given one. */
  code: string | null
  phone: string | null
  templateId: string | null
}

/** What a new person gets until someone says otherwise. */
export const NEW_GUEST_FIELDS = {
  tableId: null,
  seatedAt: null,
  attendsChurch: true,
  attendsDinner: true,
  dinnerUndecided: false,
  rsvp: 'waiting',
  checkBackOn: null,
  dietary: [],
  dietaryOther: null,
  side: 'both',
  code: null,
  phone: null,
  templateId: null,
} as const satisfies Omit<Guest, 'id' | 'inviteId' | 'name' | 'position'>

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

const personSchema = z.object({
  name,
  attendsChurch: z.boolean(),
  attendsDinner: z.boolean(),
  rsvp: z.enum(RSVPS),
})
export type PersonDraft = z.input<typeof personSchema>

/**
 * What the Add guest form sends: the group, and each person in order with what they're invited
 * to and their RSVP. Dietary needs in the planner are set for the whole group for now and saved on
 * each person (the guest page asks each person once that section goes live).
 */
export const inviteDraftSchema = z.object({
  name,
  dietary: z.array(z.enum(DIETARY_NEEDS)).transform((needs) => [...new Set(needs)]),
  dietaryOther: optionalText(NAME_MAX_LENGTH),
  notes: optionalText(NOTES_MAX_LENGTH),
  people: z.array(personSchema).min(1, 'Add at least one person.'),
})
export type InviteDraft = z.input<typeof inviteDraftSchema>

type Invited = Pick<Guest, 'attendsChurch' | 'attendsDinner'>

/** On the list but not invited to either part. */
export const isNotInviting = (guest: Invited) => !guest.attendsChurch && !guest.attendsDinner

/** Can be given a dinner seat: invited to dinner and hasn't said No. */
export const isSeatable = (guest: Pick<Guest, 'attendsDinner' | 'rsvp'>) =>
  guest.attendsDinner && guest.rsvp !== 'no'

/** The guest list's filter chips. */
export const GUEST_FILTERS = ['all', 'church', 'dinner', 'not-inviting'] as const
export type GuestFilter = (typeof GUEST_FILTERS)[number]

export const GUEST_FILTER_LABELS: Record<GuestFilter, string> = {
  all: 'All',
  church: 'Church',
  dinner: 'Dinner',
  'not-inviting': 'Not inviting',
}

/** A group shows under a filter when anyone in it matches (everyone, for "Not inviting"). */
export const matchesFilter = (people: readonly Guest[], filter: GuestFilter) => {
  if (filter === 'church') return people.some((guest) => guest.attendsChurch)
  if (filter === 'dinner') return people.some((guest) => guest.attendsDinner)
  if (filter === 'not-inviting') return people.length > 0 && people.every(isNotInviting)
  return true
}

/** A group's guests in their order in it. */
export const guestsOf = (inviteId: string, guests: readonly Guest[]) =>
  guests.filter((guest) => guest.inviteId === inviteId).sort((a, b) => a.position - b.position)

/** "Vegetarian · No peanuts · Shellfish", or null with none. */
export const dietaryText = (guest: Pick<Guest, 'dietary' | 'dietaryOther'>) => {
  const needs = [
    ...guest.dietary.map((need) => DIETARY_LABELS[need]),
    ...(guest.dietaryOther ? [guest.dietaryOther] : []),
  ]
  return needs.length > 0 ? needs.join(' · ') : null
}
