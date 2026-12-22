import { z } from 'zod'
import {
  RSVPS,
  SECTION_KEYS,
  SECTION_STATUSES,
  WEDDING_EVENTS,
  type SectionKey,
} from './wedding.constants'

/**
 * What the guest page shows one guest, as `wedding_public.page` sends it (ADR-0018). Parsed with
 * zod so a changed function shows up as a clear error, not a wrong screen.
 */
const sectionSchema = z.object({
  key: z.enum(SECTION_KEYS),
  status: z.enum(SECTION_STATUSES),
  title: z.string().nullable(),
  body: z.string().nullable(),
  liveFrom: z.string().nullable(),
})
export type Section = z.infer<typeof sectionSchema>

const memberSchema = z.object({
  id: z.string(),
  name: z.string(),
  attendsChurch: z.boolean(),
  attendsDinner: z.boolean(),
  // Church and dinner answered apart (ADR-0020). The function still sends the old `rsvp` and
  // `checkBackOn` until the cleanup migration; zod drops them.
  churchRsvp: z.enum(RSVPS),
  churchCheckBackOn: z.string().nullable(),
  dinnerRsvp: z.enum(RSVPS),
  dinnerCheckBackOn: z.string().nullable(),
  /** Their own reply-by date, or the shared one when they have none. */
  replyBy: z.string().nullable(),
  answeredAt: z.string().nullable(),
  answeredByName: z.string().nullable(),
})
export type GroupMember = z.infer<typeof memberSchema>

export const guestPageSchema = z.object({
  me: z.object({
    id: z.string(),
    name: z.string(),
    greeting: z.string().nullable(),
    howWeKnow: z.string().nullable(),
    lastVisitAt: z.string().nullable(),
    lastAnswers: z.array(
      z.object({
        guestId: z.string(),
        name: z.string(),
        event: z.enum(WEDDING_EVENTS),
        rsvp: z.enum(RSVPS),
        checkBackOn: z.string().nullable(),
      }),
    ),
  }),
  group: z.array(memberSchema),
  songs: z.array(
    z.object({
      id: z.string(),
      url: z.string().nullable(),
      title: z.string().nullable(),
      artist: z.string().nullable(),
      byName: z.string(),
      mine: z.boolean(),
    }),
  ),
  sections: z.array(sectionSchema),
  story: z.array(
    z.object({
      title: z.string(),
      happenedOn: z.string().nullable(),
      body: z.string().nullable(),
      photoPath: z.string().nullable(),
      /** Added by the server: a short-lived signed link to the photo. */
      photoUrl: z.string().nullable().optional(),
    }),
  ),
  wedding: z
    .object({ date: z.string().nullable(), replyBy: z.string().nullable(), today: z.string() })
    .nullable(),
})
export type GuestPage = z.infer<typeof guestPageSchema>

/** A section of the page, or null when it is hidden (the database leaves hidden ones out). */
export const sectionOf = (page: GuestPage, key: SectionKey) =>
  page.sections.find((section) => section.key === key) ?? null

/** A live section that went live after the guest's last visit gets a "New" badge. */
export const isNewSince = (section: Section, lastVisitAt: Date | null) =>
  section.status === 'live' &&
  lastVisitAt !== null &&
  section.liveFrom !== null &&
  new Date(section.liveFrom) > lastVisitAt

/** How a typed code is compared: spaces and capitals don't matter. */
export const normaliseCode = (code: string) => code.trim().toLowerCase()
