import type { DateKey } from '../domain/wedding-day.entity'
import type { GuestPage, Section } from '../domain/wedding-guest-page.entity'
import { guestsOf, type Guest, type Invite } from '../domain/wedding-invite.entity'
import { normaliseCode } from '../domain/wedding-guest-page.entity'
import type { WeddingSettings } from '../domain/wedding-settings.entity'
import type { GuestPageRepository, SongRequest } from './wedding-guest-page.repository'

/** Everything the guest page reads, for sample mode and tests. */
export type GuestPageSeed = {
  settings: WeddingSettings & { replyBy: DateKey | null }
  invites: Invite[]
  guests: Guest[]
  /** guestId → key → words, like `greeting` and `how_we_know`. */
  placeholders: Record<string, Record<string, string>>
  sections: Section[]
  story: GuestPage['story']
}

type Song = SongRequest & { id: string; guestId: string; at: number; isDeleted: boolean }
type Answer = {
  guestId: string
  answeredBy: string
  rsvp: Guest['rsvp']
  checkBackOn: DateKey | null
  at: Date
}

const LIMIT = 10
const WINDOW_MS = 15 * 60 * 1000

/**
 * The guest page on memory, with the same rules as the `wedding_public` functions: codes ignore
 * spaces and capitals, ten wrong codes in 15 minutes lock a client out, a token sees only its
 * group, and answers close after the reply-by date.
 */
export const createMemoryGuestPageRepository = (
  seed: GuestPageSeed,
  clock: { now: () => Date; today: () => DateKey } = {
    now: () => new Date(),
    today: () => new Date().toISOString().slice(0, 10),
  },
): GuestPageRepository => {
  const guests = seed.guests.map((guest) => ({ ...guest }))
  const tokens = new Map<string, string>()
  const attempts: { client: string; ok: boolean; at: number }[] = []
  const visits = new Map<string, Date[]>()
  const answers: Answer[] = []
  const answeredBy = new Map<string, { by: string; at: Date }>()
  const songs: Song[] = []
  let ids = 0

  const me = (token: string) => {
    const guestId = tokens.get(token)
    const guest = guests.find((each) => each.id === guestId)
    const invite = seed.invites.find((each) => each.id === guest?.inviteId)
    return guest && invite ? guest : null
  }
  const groupOf = (guest: Guest) => guestsOf(guest.inviteId, guests)
  const nameOf = (id: string | undefined) => guests.find((guest) => guest.id === id)?.name ?? null

  return {
    open: async (code, clientHash) => {
      if (!clientHash) return { ok: false, error: 'invalid-input' }
      const since = clock.now().getTime() - WINDOW_MS
      const failures = attempts.filter(
        (each) => each.client === clientHash && !each.ok && each.at > since,
      )
      if (failures.length >= LIMIT) return { ok: false, error: 'rate-limited' }
      const guest = guests.find(
        (each) => each.code !== null && normaliseCode(each.code) === normaliseCode(code),
      )
      attempts.push({ client: clientHash, ok: Boolean(guest), at: clock.now().getTime() })
      if (!guest) return { ok: false, error: 'wrong-code' }
      const token = `memory-${guest.id}-${++ids}`
      tokens.set(token, guest.id)
      return { ok: true, value: token }
    },

    page: async (token) => {
      const guest = me(token)
      if (!guest) return null
      const before = visits.get(guest.id) ?? []
      const lastVisitAt = before.at(-1) ?? null
      const group = groupOf(guest)
      const dietaryLive = seed.sections.some(
        (each) => each.key === 'dietary' && each.status === 'live',
      )
      const lastAnswers = group.flatMap((person) => {
        const mine = answers.filter(
          (answer) =>
            answer.guestId === person.id &&
            answer.answeredBy === guest.id &&
            (lastVisitAt === null || answer.at <= lastVisitAt),
        )
        const last = mine.at(-1)
        return last
          ? [
              {
                guestId: person.id,
                name: person.name,
                rsvp: last.rsvp,
                checkBackOn: last.checkBackOn,
              },
            ]
          : []
      })
      visits.set(guest.id, [...before, clock.now()])
      const groupIds = new Set(group.map((person) => person.id))
      return {
        me: {
          id: guest.id,
          name: guest.name,
          greeting: seed.placeholders[guest.id]?.greeting ?? null,
          howWeKnow: seed.placeholders[guest.id]?.how_we_know ?? null,
          lastVisitAt: lastVisitAt?.toISOString() ?? null,
          lastAnswers,
        },
        group: group.map((person) => {
          const answered = answeredBy.get(person.id)
          return {
            id: person.id,
            name: person.name,
            attendsChurch: person.attendsChurch,
            attendsDinner: person.attendsDinner,
            rsvp: person.rsvp,
            checkBackOn: person.checkBackOn,
            answeredAt: answered?.at.toISOString() ?? null,
            answeredByName: nameOf(answered?.by),
            ...(dietaryLive ? { dietary: person.dietary, dietaryOther: person.dietaryOther } : {}),
          }
        }),
        songs: songs
          .filter((song) => !song.isDeleted && groupIds.has(song.guestId))
          .map((song) => ({
            id: song.id,
            url: song.url,
            title: song.title,
            artist: song.artist,
            byName: nameOf(song.guestId) ?? '',
            mine: song.guestId === guest.id,
          })),
        sections: seed.sections.filter((section) => section.status !== 'hidden'),
        story: seed.story,
        wedding: {
          date: seed.settings.weddingDate,
          replyBy: seed.settings.replyBy,
          today: clock.today(),
        },
      }
    },

    saveRsvp: async (token, guestId, rsvp, checkBackOn) => {
      const guest = me(token)
      if (!guest) return { ok: false, error: 'signed-out' }
      if (seed.settings.replyBy !== null && clock.today() > seed.settings.replyBy) {
        return { ok: false, error: 'rsvp-closed' }
      }
      const target = groupOf(guest).find((person) => person.id === guestId)
      if (!target) return { ok: false, error: 'not-in-group' }
      if (!target.attendsChurch && !target.attendsDinner) return { ok: false, error: 'not-invited' }
      target.rsvp = rsvp
      target.checkBackOn = rsvp === 'maybe' && checkBackOn ? `${checkBackOn.slice(0, 7)}-01` : null
      answeredBy.set(target.id, { by: guest.id, at: clock.now() })
      answers.push({
        guestId: target.id,
        answeredBy: guest.id,
        rsvp,
        checkBackOn: target.checkBackOn,
        at: clock.now(),
      })
      return { ok: true, value: undefined }
    },

    addSong: async (token, song) => {
      const guest = me(token)
      if (!guest) return { ok: false, error: 'signed-out' }
      const url = song.url?.trim() || null
      const title = song.title?.trim() || null
      if ((!url && !title) || (url !== null && !url.startsWith('https://'))) {
        return { ok: false, error: 'invalid-input' }
      }
      const id = `song-${++ids}`
      songs.push({
        id,
        guestId: guest.id,
        url,
        title,
        artist: song.artist?.trim() || null,
        at: Date.now(),
        isDeleted: false,
      })
      return { ok: true, value: id }
    },

    removeSong: async (token, songId) => {
      const guest = me(token)
      if (!guest) return { ok: false, error: 'signed-out' }
      const song = songs.find(
        (each) => each.id === songId && each.guestId === guest.id && !each.isDeleted,
      )
      if (!song) return { ok: false, error: 'not-yours' }
      song.isDeleted = true
      return { ok: true, value: undefined }
    },

    close: async (token) => {
      tokens.delete(token)
    },
  }
}
