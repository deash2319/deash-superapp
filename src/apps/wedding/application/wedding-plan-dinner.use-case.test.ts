import { beforeEach, describe, expect, it } from 'vitest'
import type { GuestCategory } from '../domain/wedding-category.entity'
import { NEW_GUEST_FIELDS, type Guest, type Invite } from '../domain/wedding-invite.entity'
import {
  mergeGuests,
  renameGuest,
  setDinnerPlan,
  setGuestAnswer,
  setGuestSide,
  setWaitlistOrder,
} from './wedding-plan-dinner.use-case'
import { createMemoryRowRepository } from './wedding-row.memory-repository'

const guest = (id: string, overrides: Partial<Guest> = {}): Guest => ({
  ...NEW_GUEST_FIELDS,
  dietary: [],
  id,
  inviteId: `invite-${id}`,
  name: id,
  position: 0,
  ...overrides,
})
const invite = (id: string, name: string, notes: string | null = null): Invite => ({
  id,
  name,
  notes,
})

let invites: ReturnType<typeof createMemoryRowRepository<Invite>>
let guests: ReturnType<typeof createMemoryRowRepository<Guest>>
let guestCategories: ReturnType<typeof createMemoryRowRepository<GuestCategory>>
let ids: number
const newId = () => `id-${++ids}`

beforeEach(() => {
  ids = 0
  invites = createMemoryRowRepository([invite('invite-a', 'Ana'), invite('invite-b', 'Ben')])
  guests = createMemoryRowRepository([
    guest('a', { name: 'Ana', tableId: 't1', seatedAt: new Date() }),
    guest('b', { name: 'Ben', attendsDinner: false, dinnerUndecided: true }),
  ])
  guestCategories = createMemoryRowRepository<GuestCategory>()
})

describe('setDinnerPlan', () => {
  it('moves people and frees the seat of anyone leaving dinner', async () => {
    expect(await setDinnerPlan({ guests })({ guestIds: ['a', 'b'], plan: 'out' })).toEqual({
      ok: true,
      value: 2,
    })
    expect(await guests.findById('a')).toMatchObject({
      attendsDinner: false,
      dinnerUndecided: false,
      tableId: null,
    })
    expect(await guests.findById('b')).toMatchObject({ dinnerUndecided: false })
  })

  it('the switch to Dinner sets no personal date', async () => {
    await setDinnerPlan({ guests })({ guestIds: ['b'], plan: 'in' })
    expect((await guests.findById('b'))?.replyBy).toBeNull()
  })

  it('an invite from the waitlist gives 14 days', async () => {
    await guests.save(
      guest('b', { attendsDinner: false, dinnerUndecided: true, waitlistPosition: 0 }),
    )
    await setDinnerPlan({ guests })({ guestIds: ['b'], plan: 'in', replyBy: '2027-04-03' })
    expect(await guests.findById('b')).toMatchObject({
      attendsDinner: true,
      replyBy: '2027-04-03',
      waitlistPosition: null,
    })
  })

  it('refuses a reply-by date that is not a date', async () => {
    expect(
      await setDinnerPlan({ guests })({ guestIds: ['b'], plan: 'in', replyBy: 'soon' }),
    ).toEqual({ ok: false, error: 'invalid-input' })
  })

  it('leaves people already there alone', async () => {
    expect(await setDinnerPlan({ guests })({ guestIds: ['a', 'b'], plan: 'in' })).toEqual({
      ok: true,
      value: 1,
    })
    expect(await guests.findById('a')).toMatchObject({ tableId: 't1' })
    expect(await guests.findById('b')).toMatchObject({
      attendsDinner: true,
      dinnerUndecided: false,
    })
  })

  it('turns down a bad plan and anyone not on the list', async () => {
    const plan = setDinnerPlan({ guests })
    expect(await plan({ guestIds: ['a'], plan: 'later' as never })).toEqual({
      ok: false,
      error: 'invalid-input',
    })
    expect(await plan({ guestIds: [], plan: 'in' })).toEqual({ ok: false, error: 'invalid-input' })
    expect(await plan({ guestIds: ['a', 'zed'], plan: 'in' })).toEqual({
      ok: false,
      error: 'not-found',
    })
  })
})

describe('setGuestAnswer', () => {
  it('keeps a seat with a dinner Yes and releases it with a No, never touching church', async () => {
    await guests.save(guest('a', { tableId: 't1', seatedAt: new Date(), churchRsvp: 'maybe' }))
    const answer = setGuestAnswer({ guests })
    expect(await answer({ guestIds: ['a'], event: 'dinner', rsvp: 'yes' })).toEqual({
      ok: true,
      value: 1,
    })
    expect(await guests.findById('a')).toMatchObject({ dinnerRsvp: 'yes', tableId: 't1' })
    await answer({ guestIds: ['a'], event: 'dinner', rsvp: 'no' })
    expect(await guests.findById('a')).toMatchObject({
      dinnerRsvp: 'no',
      tableId: null,
      churchRsvp: 'maybe',
    })
  })

  it('refuses anyone not invited to that event, and bad input', async () => {
    const answer = setGuestAnswer({ guests })
    expect(await answer({ guestIds: ['a', 'b'], event: 'dinner', rsvp: 'yes' })).toEqual({
      ok: false,
      error: 'invalid-input',
    })
    expect((await guests.findById('a'))?.dinnerRsvp).toBe('waiting')
    expect(await answer({ guestIds: ['a'], event: 'party' as 'dinner', rsvp: 'yes' })).toEqual({
      ok: false,
      error: 'invalid-input',
    })
    expect(await answer({ guestIds: ['gone'], event: 'church', rsvp: 'yes' })).toEqual({
      ok: false,
      error: 'not-found',
    })
  })
})

describe('setWaitlistOrder', () => {
  it('saves the order as 0, 1, 2', async () => {
    await guests.save(guest('c', { attendsDinner: false, dinnerUndecided: true }))
    expect(await setWaitlistOrder({ guests })({ guestIds: ['c', 'b'] })).toEqual({
      ok: true,
      value: 2,
    })
    expect((await guests.findById('c'))?.waitlistPosition).toBe(0)
    expect((await guests.findById('b'))?.waitlistPosition).toBe(1)
  })

  it('refuses anyone not on the waitlist, repeats and unknown people', async () => {
    const order = setWaitlistOrder({ guests })
    expect(await order({ guestIds: ['b', 'a'] })).toEqual({ ok: false, error: 'invalid-input' })
    expect(await order({ guestIds: ['b', 'b'] })).toEqual({ ok: false, error: 'invalid-input' })
    expect(await order({ guestIds: ['gone'] })).toEqual({ ok: false, error: 'not-found' })
  })
})

describe('setGuestSide', () => {
  it("puts people on one side's list", async () => {
    expect(await setGuestSide({ guests })({ guestIds: ['a', 'b'], side: 'ash' })).toEqual({
      ok: true,
      value: 2,
    })
    expect((await guests.list()).map((each) => each.side)).toEqual(['ash', 'ash'])
    expect(await setGuestSide({ guests })({ guestIds: ['a'], side: 'nobody' as never })).toEqual({
      ok: false,
      error: 'invalid-input',
    })
    expect(await setGuestSide({ guests })({ guestIds: ['zed'], side: 'deon' })).toEqual({
      ok: false,
      error: 'not-found',
    })
  })
})

describe('renameGuest', () => {
  it('renames the person, and their group of one when it carries their name', async () => {
    const result = await renameGuest({ invites, guests })({ guestId: 'a', name: ' Ana (church) ' })
    expect(result).toMatchObject({ ok: true, value: { name: 'Ana (church)' } })
    expect(await invites.findById('invite-a')).toMatchObject({ name: 'Ana (church)' })
  })

  it("keeps a family's name when one of them is renamed", async () => {
    await invites.save(invite('fam', 'The Tans'))
    await guests.save(guest('t1', { inviteId: 'fam', name: 'Mei' }))
    await guests.save(guest('t2', { inviteId: 'fam', name: 'Jun', position: 1 }))
    await renameGuest({ invites, guests })({ guestId: 't1', name: 'Mei Tan' })
    expect(await invites.findById('fam')).toMatchObject({ name: 'The Tans' })
  })

  it('turns down a blank name and someone not on the list', async () => {
    expect(await renameGuest({ invites, guests })({ guestId: 'a', name: ' ' })).toEqual({
      ok: false,
      error: 'invalid-input',
    })
    expect(await renameGuest({ invites, guests })({ guestId: 'zed', name: 'Zed' })).toEqual({
      ok: false,
      error: 'not-found',
    })
  })
})

describe('mergeGuests', () => {
  const merge = () => mergeGuests({ invites, guests, guestCategories, newId })

  beforeEach(async () => {
    await invites.save(invite('invite-a2', 'Ana', 'Marked double on the list'))
    await guests.save(
      guest('a2', { inviteId: 'invite-a2', name: 'Ana', side: 'ash', attendsDinner: false }),
    )
    await guests.save(guest('a', { name: 'Ana', side: 'deon', ...{ attendsDinner: false } }))
    await guestCategories.save({ id: 'l1', guestId: 'a', categoryId: 'work' })
    await guestCategories.save({ id: 'l2', guestId: 'a2', categoryId: 'work' })
    await guestCategories.save({ id: 'l3', guestId: 'a2', categoryId: 'church' })
  })

  it("keeps one, with both sides and both lists' groups, and removes the other", async () => {
    await guests.save({ ...(await guests.findById('a2'))!, dinnerUndecided: true })
    const result = await merge()({ keepId: 'a', removeId: 'a2' })
    expect(result).toMatchObject({
      ok: true,
      value: { id: 'a', side: 'both', attendsDinner: false, dinnerUndecided: true },
    })
    expect(await guests.findById('a2')).toBeNull()
    expect(await invites.findById('invite-a2')).toBeNull()
    expect(await invites.findById('invite-a')).toMatchObject({ notes: 'Marked double on the list' })
    expect(
      (await guestCategories.list()).map((link) => [link.guestId, link.categoryId]).sort(),
    ).toEqual([
      ['a', 'church'],
      ['a', 'work'],
    ])
  })

  it('keeps the fuller dinner plan and the side when both came from one list', async () => {
    await guests.save({ ...(await guests.findById('a2'))!, side: 'deon', attendsDinner: true })
    const result = await merge()({ keepId: 'a', removeId: 'a2' })
    expect(result).toMatchObject({ ok: true, value: { side: 'deon', attendsDinner: true } })
  })

  it("keeps the other's group when others are still in it", async () => {
    await guests.save(guest('a3', { inviteId: 'invite-a2', name: 'Kid', position: 1 }))
    await merge()({ keepId: 'a', removeId: 'a2' })
    expect(await invites.findById('invite-a2')).not.toBeNull()
  })

  it('turns down the same person twice and anyone not on the list', async () => {
    expect(await merge()({ keepId: 'a', removeId: 'a' })).toEqual({
      ok: false,
      error: 'invalid-input',
    })
    expect(await merge()({ keepId: 'a', removeId: 'zed' })).toEqual({
      ok: false,
      error: 'not-found',
    })
  })
})
