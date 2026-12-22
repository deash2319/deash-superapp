import type { Result } from '@/lib/result'
import type { DateKey } from '../domain/wedding-day.entity'
import type { GuestPage } from '../domain/wedding-guest-page.entity'
import type { Rsvp, WeddingEvent } from '../domain/wedding.constants'

/** What can go wrong on the guest page; each maps to a line of copy on the page. */
export type GuestPageError =
  | 'wrong-code'
  | 'rate-limited'
  | 'rsvp-closed'
  | 'not-in-group'
  | 'not-invited'
  | 'not-yours'
  | 'invalid-input'
  | 'signed-out'

/** A guest's answer; `waiting` is never sent from the page. */
export type GuestAnswer = Exclude<Rsvp, 'waiting'>

export type SongRequest = { url: string | null; title: string | null; artist: string | null }

/**
 * The guest page's only way into wedding data (ADR-0018): a code opens a session, and the
 * session's token is all the other calls take. On Supabase each call is one `wedding_public`
 * function; in sample mode a memory version keeps the same rules (ADR-0007).
 */
export type GuestPageRepository = {
  open: (
    code: string,
    clientHash: string,
  ) => Promise<Result<string, 'wrong-code' | 'rate-limited' | 'invalid-input'>>
  page: (token: string) => Promise<GuestPage | null>
  saveRsvp: (
    token: string,
    guestId: string,
    event: WeddingEvent,
    rsvp: GuestAnswer,
    checkBackOn: DateKey | null,
  ) => Promise<Result<void, GuestPageError>>
  addSong: (token: string, song: SongRequest) => Promise<Result<string, GuestPageError>>
  removeSong: (token: string, songId: string) => Promise<Result<void, GuestPageError>>
  close: (token: string) => Promise<void>
}
