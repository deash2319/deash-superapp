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
  type WeddingEvent,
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
  /** Their church answer; counts only while invited to church (ADR-0020). */
  churchRsvp: Rsvp
  /** For a church maybe: the month (its first day) they asked us to check back. */
  churchCheckBackOn: DateKey | null
  /** Their dinner answer; counts only while invited to dinner, and alone decides the seat. */
  dinnerRsvp: Rsvp
  /** For a dinner maybe: the month to check back, never after their reply-by date. */
  dinnerCheckBackOn: DateKey | null
  /** Their own reply-by date, for people invited later; null uses the one in Settings. */
  replyBy: DateKey | null
  /** Order on the dinner waitlist, lowest first; null goes last. */
  waitlistPosition: number | null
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
  churchRsvp: 'waiting',
  churchCheckBackOn: null,
  dinnerRsvp: 'waiting',
  dinnerCheckBackOn: null,
  replyBy: null,
  waitlistPosition: null,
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
  /** The guest being changed, or null for someone new to the group. */
  id: z.string().min(1).nullable(),
  name,
  attendsChurch: z.boolean(),
  attendsDinner: z.boolean(),
  /**
   * Their answers, only where we changed them. Left out, the saved answer stays, so a page opened
   * before the guest replied never puts back what it showed then.
   */
  churchRsvp: z.enum(RSVPS).optional(),
  dinnerRsvp: z.enum(RSVPS).optional(),
})
export type PersonDraft = z.input<typeof personSchema>

/** What one person is invited to and answered, as the forms show it. */
export type PersonAnswers = Required<Omit<PersonDraft, 'id' | 'name'>>

/**
 * What the Add guest form sends: the group, and each person in order with what they're invited
 * to and their answer to each. Dietary needs in the planner are set for the whole group for now and saved on
 * each person (the guest page asks each person once that section goes live).
 */
export const inviteDraftSchema = z.object({
  name,
  dietary: z.array(z.enum(DIETARY_NEEDS)).transform((needs) => [...new Set(needs)]),
  dietaryOther: optionalText(NAME_MAX_LENGTH),
  notes: optionalText(NOTES_MAX_LENGTH),
  people: z.array(personSchema).min(1, 'Add at least one person.'),
  /** Guests taken off the group. Anyone in it who is in neither list is left alone. */
  removedIds: z.array(z.string().min(1)),
})
export type InviteDraft = z.input<typeof inviteDraftSchema>

type Invited = Pick<Guest, 'attendsChurch' | 'attendsDinner'>

/** On the list but not invited to either part. */
export const isNotInviting = (guest: Invited) => !guest.attendsChurch && !guest.attendsDinner

/** Can be given a dinner seat: invited to dinner and hasn't said No to it (ADR-0020). */
export const isSeatable = (guest: Pick<Guest, 'attendsDinner' | 'dinnerRsvp'>) =>
  guest.attendsDinner && guest.dinnerRsvp !== 'no'

/** Whether they're invited to that event. */
export const isInvitedTo = (guest: Invited, event: WeddingEvent) =>
  event === 'church' ? guest.attendsChurch : guest.attendsDinner

type Answers = Pick<Guest, 'churchRsvp' | 'churchCheckBackOn' | 'dinnerRsvp' | 'dinnerCheckBackOn'>

/** Their answer to one event and its check-back month. */
export const answerFor = (guest: Answers, event: WeddingEvent) =>
  event === 'church'
    ? { rsvp: guest.churchRsvp, checkBackOn: guest.churchCheckBackOn }
    : { rsvp: guest.dinnerRsvp, checkBackOn: guest.dinnerCheckBackOn }

/**
 * The guest with a new answer to one event. A month is kept only for a maybe, and a dinner No
 * gives up the table seat (ADR-0020).
 */
export const withAnswer = (
  guest: Guest,
  event: WeddingEvent,
  rsvp: Rsvp,
  checkBackOn: DateKey | null = null,
): Guest => {
  const month = rsvp === 'maybe' ? checkBackOn : null
  if (event === 'church') return { ...guest, churchRsvp: rsvp, churchCheckBackOn: month }
  return {
    ...guest,
    dinnerRsvp: rsvp,
    dinnerCheckBackOn: month,
    ...(rsvp === 'no' ? { tableId: null, seatedAt: null } : {}),
  }
}

/** Answers to events they aren't invited to go back to waiting: only invited answers count. */
export const withInvitedAnswers = <T extends Invited & Answers>(guest: T): T => ({
  ...guest,
  ...(guest.attendsChurch ? {} : { churchRsvp: 'waiting', churchCheckBackOn: null }),
  ...(guest.attendsDinner ? {} : { dinnerRsvp: 'waiting', dinnerCheckBackOn: null }),
})

/** The guest list's filter chips. */
export const GUEST_FILTERS = ['all', 'church', 'dinner', 'not-inviting'] as const
export type GuestFilter = (typeof GUEST_FILTERS)[number]

export const GUEST_FILTER_LABELS: Record<GuestFilter, string> = {
  all: 'All',
  church: 'Church',
  dinner: 'Dinner',
  'not-inviting': 'Not inviting',
}

/**
 * A group shows under a filter when anyone in it matches (everyone, for "Not inviting"). With
 * Church or Dinner and an answer, that person must also have given that answer to it.
 */
export const matchesFilter = (
  people: readonly Guest[],
  filter: GuestFilter,
  answer: Rsvp | 'all' = 'all',
) => {
  if (filter === 'church' || filter === 'dinner')
    return people.some(
      (guest) =>
        isInvitedTo(guest, filter) &&
        (answer === 'all' || answerFor(guest, filter).rsvp === answer),
    )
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
