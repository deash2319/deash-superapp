import { beforeEach, describe, expect, it } from 'vitest'
import { NEW_GUEST_FIELDS, type Guest } from '../domain/wedding-invite.entity'
import {
  createMemoryGuestPageRepository,
  type GuestPageSeed,
} from './wedding-guest-page.memory-repository'

const person = (
  id: string,
  inviteId: string,
  position: number,
  overrides: Partial<Guest> = {},
): Guest => ({
  ...NEW_GUEST_FIELDS,
  dietary: [],
  id,
  inviteId,
  name: id,
  position,
  code: `${id}-code`,
  ...overrides,
})

const seed: GuestPageSeed = {
  settings: {
    weddingDate: '2027-11-27',
    budgetCents: null,
    defaultTableSeats: 6,
    dinnerPaxLimit: null,
    replyBy: '2027-03-31',
  },
  invites: [
    { id: 'tan', name: 'Tan family', notes: null },
    { id: 'lee', name: 'Lee', notes: null },
  ],
  guests: [
    person('ben', 'tan', 0, { code: 'Tan1234' }),
    person('may', 'tan', 1, { attendsDinner: false }),
    person('baby', 'tan', 2, { attendsChurch: false, attendsDinner: false }),
    person('kit', 'lee', 0),
  ],
  placeholders: { ben: { greeting: 'Hi Ben!' } },
  sections: [
    { key: 'rsvp', status: 'live', title: null, body: null, liveFrom: null },
    { key: 'wishes', status: 'hidden', title: null, body: null, liveFrom: null },
  ],
  story: [],
}

let now: Date
let today: string
const repo = () => createMemoryGuestPageRepository(seed, { now: () => now, today: () => today })

beforeEach(() => {
  now = new Date('2027-01-10T00:00:00Z')
  today = '2027-01-10'
})

const openAs = async (pages: ReturnType<typeof repo>, code: string) => {
  const opened = await pages.open(code, 'client')
  if (!opened.ok) throw new Error(opened.error)
  return opened.value
}

describe('memory guest page', () => {
  it('opens with a code typed in any case, and shows only the group', async () => {
    const pages = repo()
    expect(await pages.open('nope', 'client')).toEqual({ ok: false, error: 'wrong-code' })
    const page = await pages.page(await openAs(pages, ' tan1234 '))
    expect(page?.me.greeting).toBe('Hi Ben!')
    expect(page?.group.map((each) => each.id)).toEqual(['ben', 'may', 'baby'])
    expect(page?.sections.map((each) => each.key)).toEqual(['rsvp'])
  })

  it('locks a client out after ten wrong codes in 15 minutes', async () => {
    const pages = repo()
    for (let tries = 0; tries < 10; tries++) await pages.open(`wrong${tries}`, 'client')
    expect(await pages.open('Tan1234', 'client')).toEqual({ ok: false, error: 'rate-limited' })
    expect((await pages.open('Tan1234', 'other')).ok).toBe(true)
    now = new Date('2027-01-10T00:16:00Z')
    expect((await pages.open('Tan1234', 'client')).ok).toBe(true)
  })

  it('answers for anyone in the group, until the reply-by date', async () => {
    const pages = repo()
    const token = await openAs(pages, 'Tan1234')
    expect(await pages.saveRsvp(token, 'kit', 'yes', null)).toEqual({
      ok: false,
      error: 'not-in-group',
    })
    expect(await pages.saveRsvp(token, 'baby', 'yes', null)).toEqual({
      ok: false,
      error: 'not-invited',
    })
    expect(await pages.saveRsvp(token, 'may', 'maybe', '2027-06-15')).toEqual({
      ok: true,
      value: undefined,
    })
    const may = (await pages.page(token))?.group[1]
    expect(may).toMatchObject({ rsvp: 'maybe', checkBackOn: '2027-06-01', answeredByName: 'ben' })
    today = '2027-04-01'
    expect(await pages.saveRsvp(token, 'may', 'no', null)).toEqual({
      ok: false,
      error: 'rsvp-closed',
    })
  })

  it('remembers the last visit and what I answered then', async () => {
    const pages = repo()
    const token = await openAs(pages, 'Tan1234')
    expect((await pages.page(token))?.me.lastVisitAt).toBeNull()
    await pages.saveRsvp(token, 'ben', 'yes', null)
    now = new Date('2027-01-11T00:00:00Z')
    await pages.page(token)
    now = new Date('2027-01-12T00:00:00Z')
    const page = await pages.page(token)
    expect(page?.me.lastVisitAt).toBe('2027-01-11T00:00:00.000Z')
    expect(page?.me.lastAnswers).toEqual([
      { guestId: 'ben', name: 'ben', rsvp: 'yes', checkBackOn: null },
    ])
  })

  it('keeps songs to the group, and lets you take back only your own', async () => {
    const pages = repo()
    const ben = await openAs(pages, 'Tan1234')
    const kit = await openAs(pages, 'kit-code')
    expect(await pages.addSong(ben, { url: 'http://x', title: null, artist: null })).toEqual({
      ok: false,
      error: 'invalid-input',
    })
    const added = await pages.addSong(kit, { url: null, title: 'Kit song', artist: null })
    if (!added.ok) throw new Error('not added')
    expect((await pages.page(ben))?.songs).toEqual([])
    expect(await pages.removeSong(ben, added.value)).toEqual({ ok: false, error: 'not-yours' })
    await pages.close(kit)
    expect(await pages.page(kit)).toBeNull()
  })
})
