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
    person('held', 'tan', 3, { attendsDinner: false, dinnerUndecided: true, code: 'Held1234' }),
    person('kit', 'lee', 0, { tableId: 't1', seatedAt: new Date('2026-12-01T00:00:00Z') }),
    person('ann', 'lee', 1, { attendsDinner: false, code: 'Ann1234' }),
  ],
  placeholders: { ben: { greeting: 'Hi Ben!' } },
  sections: [
    { key: 'rsvp', status: 'live', title: null, body: null, liveFrom: null },
    { key: 'wishes', status: 'hidden', title: null, body: null, liveFrom: null },
    { key: 'songs', status: 'live', title: null, body: null, liveFrom: null },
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
    // Someone on the dinner waitlist is held: not shown to their group.
    expect(page?.group.map((each) => each.id)).toEqual(['ben', 'may', 'baby'])
    expect(page?.sections.map((each) => each.key)).toEqual(['rsvp', 'songs'])
  })

  it('opens nothing for someone held on the waitlist', async () => {
    expect(await repo().open('Held1234', 'client')).toEqual({ ok: false, error: 'wrong-code' })
  })

  it('shows someone at church only nothing about dinner', async () => {
    const pages = repo()
    const kitToken = await openAs(pages, 'kit-code')
    await pages.saveRsvp(kitToken, 'kit', 'dinner', 'yes', null)
    const page = await pages.page(await openAs(pages, 'Ann1234'))
    expect(page?.group[0]).toMatchObject({ id: 'kit', attendsDinner: false, dinnerRsvp: 'waiting' })
    expect(page?.sections.map((each) => each.key)).toEqual(['rsvp'])
    const ann = await openAs(pages, 'Ann1234')
    expect(await pages.saveRsvp(ann, 'kit', 'dinner', 'no', null)).toEqual({
      ok: false,
      error: 'not-invited',
    })
  })

  it('gives up the seat on a dinner No, and keeps dinner maybes inside the reply-by date', async () => {
    const pages = repo()
    const token = await openAs(pages, 'kit-code')
    expect(await pages.saveRsvp(token, 'kit', 'dinner', 'maybe', '2027-05-01')).toEqual({
      ok: false,
      error: 'invalid-input',
    })
    expect((await pages.saveRsvp(token, 'kit', 'church', 'maybe', '2027-05-01')).ok).toBe(true)
    expect((await pages.saveRsvp(token, 'kit', 'dinner', 'no', null)).ok).toBe(true)
    expect((await pages.page(token))?.group[0]).toMatchObject({
      churchRsvp: 'maybe',
      churchCheckBackOn: '2027-05-01',
      dinnerRsvp: 'no',
    })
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
    expect(await pages.saveRsvp(token, 'kit', 'church', 'yes', null)).toEqual({
      ok: false,
      error: 'not-in-group',
    })
    expect(await pages.saveRsvp(token, 'held', 'church', 'yes', null)).toEqual({
      ok: false,
      error: 'not-in-group',
    })
    expect(await pages.saveRsvp(token, 'baby', 'church', 'yes', null)).toEqual({
      ok: false,
      error: 'not-invited',
    })
    expect(await pages.saveRsvp(token, 'may', 'dinner', 'yes', null)).toEqual({
      ok: false,
      error: 'not-invited',
    })
    expect(await pages.saveRsvp(token, 'may', 'church', 'maybe', '2027-06-15')).toEqual({
      ok: true,
      value: undefined,
    })
    const may = (await pages.page(token))?.group[1]
    expect(may).toMatchObject({
      churchRsvp: 'maybe',
      churchCheckBackOn: '2027-06-01',
      replyBy: '2027-03-31',
      answeredByName: 'ben',
    })
    today = '2027-04-01'
    expect(await pages.saveRsvp(token, 'may', 'church', 'no', null)).toEqual({
      ok: false,
      error: 'rsvp-closed',
    })
  })

  it('lets someone invited later answer until their own date', async () => {
    const pages = createMemoryGuestPageRepository(
      { ...seed, guests: [person('late', 'lee', 0, { replyBy: '2027-04-14' })] },
      { now: () => now, today: () => '2027-04-10' },
    )
    const token = await openAs(pages, 'late-code')
    expect((await pages.saveRsvp(token, 'late', 'dinner', 'yes', null)).ok).toBe(true)
    expect((await pages.page(token))?.group[0]?.replyBy).toBe('2027-04-14')
  })

  it('remembers the last visit and what I answered then', async () => {
    const pages = repo()
    const token = await openAs(pages, 'Tan1234')
    expect((await pages.page(token))?.me.lastVisitAt).toBeNull()
    await pages.saveRsvp(token, 'ben', 'church', 'yes', null)
    await pages.saveRsvp(token, 'ben', 'dinner', 'maybe', '2027-02-01')
    now = new Date('2027-01-11T00:00:00Z')
    await pages.page(token)
    now = new Date('2027-01-12T00:00:00Z')
    const page = await pages.page(token)
    expect(page?.me.lastVisitAt).toBe('2027-01-11T00:00:00.000Z')
    expect(page?.me.lastAnswers).toEqual([
      { guestId: 'ben', name: 'ben', event: 'church', rsvp: 'yes', checkBackOn: null },
      { guestId: 'ben', name: 'ben', event: 'dinner', rsvp: 'maybe', checkBackOn: '2027-02-01' },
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
