import { beforeEach, describe, expect, it } from 'vitest'
import type { Guest, Invite, PersonDraft } from '../domain/wedding-invite.entity'
import { createMemoryRowRepository } from './wedding-row.memory-repository'
import { deleteInvite, saveInvite } from './wedding-save-invite.use-case'

const person = (name: string, overrides: Partial<PersonDraft> = {}): PersonDraft => ({
  id: null,
  name,
  attendsChurch: true,
  attendsDinner: true,
  churchRsvp: 'yes',
  dinnerRsvp: 'yes',
  ...overrides,
})

const draft = {
  name: 'Sample family',
  dietary: ['halal' as const],
  dietaryOther: null,
  notes: null,
  people: [person('Ana'), person('Ben')],
  removedIds: [],
}

// What the second save sends: the two people the first one added.
const ANA = { id: 'id-2' }
const BEN = { id: 'id-3' }
const again = { ...draft, people: [person('Ana', ANA), person('Ben', BEN)] }

let invites: ReturnType<typeof createMemoryRowRepository<Invite>>
let guests: ReturnType<typeof createMemoryRowRepository<Guest>>
let ids: number
const newId = () => `id-${++ids}`

beforeEach(() => {
  invites = createMemoryRowRepository<Invite>()
  guests = createMemoryRowRepository<Guest>()
  ids = 0
})

const sortedGuests = async () => (await guests.list()).sort((a, b) => a.position - b.position)

describe('saveInvite', () => {
  it('adds a group with a guest for each person, with their own parts and answer', async () => {
    const result = await saveInvite({ invites, guests, newId })({
      id: null,
      draft: {
        ...draft,
        people: [
          person('Ana'),
          person('Ben', { attendsDinner: false, churchRsvp: 'maybe', dinnerRsvp: 'maybe' }),
        ],
      },
    })
    expect(result).toEqual({ ok: true, value: { id: 'id-1', name: 'Sample family', notes: null } })
    expect(await sortedGuests()).toMatchObject([
      {
        id: 'id-2',
        inviteId: 'id-1',
        name: 'Ana',
        position: 0,
        tableId: null,
        attendsDinner: true,
        churchRsvp: 'yes',
        dinnerRsvp: 'yes',
        dietary: ['halal'],
        side: 'both',
      },
      {
        id: 'id-3',
        inviteId: 'id-1',
        name: 'Ben',
        position: 1,
        tableId: null,
        attendsDinner: false,
        churchRsvp: 'maybe',
        // Not invited to dinner, so that answer goes back to waiting.
        dinnerRsvp: 'waiting',
      },
    ])
  })

  it('keeps seats when names change and removes people taken off', async () => {
    await saveInvite({ invites, guests, newId })({ id: null, draft })
    const seatedAt = new Date(2030, 0, 1)
    const ana = (await guests.findById('id-2')) as Guest
    await guests.save({ ...ana, tableId: 't1', seatedAt })
    await saveInvite({ invites, guests, newId })({
      id: 'id-1',
      draft: { ...draft, people: [person('Ana Rivera', ANA)], removedIds: ['id-3'] },
    })
    expect(await guests.list()).toEqual([{ ...ana, name: 'Ana Rivera', tableId: 't1', seatedAt }])
  })

  it('unseats only the person who says No to dinner, and keeps their code', async () => {
    await saveInvite({ invites, guests, newId })({ id: null, draft })
    const ana = (await guests.findById('id-2')) as Guest
    const ben = (await guests.findById('id-3')) as Guest
    await guests.save({ ...ana, tableId: 't1', seatedAt: new Date(), code: 'Ana1234' })
    await guests.save({ ...ben, tableId: 't1', seatedAt: new Date() })
    await saveInvite({ invites, guests, newId })({
      id: 'id-1',
      draft: {
        ...draft,
        people: [
          person('Ana', { ...ANA, dinnerRsvp: 'no' }),
          person('Ben', { ...BEN, churchRsvp: 'no' }),
        ],
      },
    })
    expect(await guests.findById('id-2')).toMatchObject({ tableId: null, code: 'Ana1234' })
    // A church No never touches the dinner seat.
    expect((await guests.findById('id-3'))?.tableId).toBe('t1')
  })

  it('drops each check-back month only when that maybe changes', async () => {
    await saveInvite({ invites, guests, newId })({ id: null, draft })
    const ana = (await guests.findById('id-2')) as Guest
    await guests.save({
      ...ana,
      churchRsvp: 'maybe',
      churchCheckBackOn: '2027-06-01',
      dinnerRsvp: 'maybe',
      dinnerCheckBackOn: '2027-02-01',
    })
    const save = saveInvite({ invites, guests, newId })
    await save({
      id: 'id-1',
      draft: {
        ...draft,
        people: [person('Ana', { ...ANA, churchRsvp: 'maybe' }), person('Ben', BEN)],
      },
    })
    expect(await guests.findById('id-2')).toMatchObject({
      churchCheckBackOn: '2027-06-01',
      dinnerCheckBackOn: null,
    })
    await save({ id: 'id-1', draft: again })
    expect((await guests.findById('id-2'))?.churchCheckBackOn).toBeNull()
  })

  it('taking someone off dinner resets only their dinner answer', async () => {
    await saveInvite({ invites, guests, newId })({ id: null, draft })
    await saveInvite({ invites, guests, newId })({
      id: 'id-1',
      draft: {
        ...draft,
        people: [person('Ana', { ...ANA, attendsDinner: false }), person('Ben', BEN)],
      },
    })
    expect(await guests.findById('id-2')).toMatchObject({
      churchRsvp: 'yes',
      dinnerRsvp: 'waiting',
    })
  })

  /** The two people as a page opened before anyone replied would send them: no answers changed. */
  const untouched = again.people.map(({ id, name, attendsChurch, attendsDinner }) => ({
    id,
    name,
    attendsChurch,
    attendsDinner,
  }))

  it('keeps an answer the guest gave since the page was opened', async () => {
    const save = saveInvite({ invites, guests, newId })
    await save({
      id: null,
      draft: {
        ...draft,
        people: ['Ana', 'Ben'].map((name) =>
          person(name, { churchRsvp: 'waiting', dinnerRsvp: 'waiting' }),
        ),
      },
    })
    const ana = (await guests.findById('id-2')) as Guest
    // Ana replies on the guest page.
    await guests.save({
      ...ana,
      churchRsvp: 'yes',
      dinnerRsvp: 'maybe',
      dinnerCheckBackOn: '2027-02-01',
    })
    await save({ id: 'id-1', draft: { ...draft, notes: 'Plus one?', people: untouched } })
    expect(await guests.findById('id-2')).toMatchObject({
      churchRsvp: 'yes',
      dinnerRsvp: 'maybe',
      dinnerCheckBackOn: '2027-02-01',
    })
    expect((await invites.findById('id-1'))?.notes).toBe('Plus one?')
  })

  it('leaves everyone else as they were when the first person is taken off', async () => {
    const save = saveInvite({ invites, guests, newId })
    await save({ id: null, draft })
    const ben = (await guests.findById('id-3')) as Guest
    const own = { tableId: 't2', seatedAt: new Date(2030, 0, 1), code: 'Ben1234', phone: '2' }
    await guests.save({ ...ben, ...own })
    await save({
      id: 'id-1',
      draft: { ...draft, people: [person('Ben', BEN)], removedIds: ['id-2'] },
    })
    expect(await guests.list()).toEqual([{ ...ben, ...own, position: 0 }])
  })

  it('keeps someone added on another phone meanwhile, after the rest', async () => {
    const save = saveInvite({ invites, guests, newId })
    await save({ id: null, draft })
    const ben = (await guests.findById('id-3')) as Guest
    await guests.save({ ...ben, id: 'cat', name: 'Cat', position: 1 })
    await save({ id: 'id-1', draft: again })
    expect((await sortedGuests()).map(({ name, position }) => [name, position])).toEqual([
      ['Ana', 0],
      ['Ben', 1],
      ['Cat', 2],
    ])
  })

  it('changes nothing when someone on the form was taken off on another phone', async () => {
    const save = saveInvite({ invites, guests, newId })
    await save({ id: null, draft })
    await guests.softDelete('id-2')
    expect(await save({ id: 'id-1', draft: { ...again, name: 'New name' } })).toEqual({
      ok: false,
      error: 'not-found',
    })
    expect((await invites.findById('id-1'))?.name).toBe('Sample family')
  })

  it('refuses bad input and an unknown invite', async () => {
    const save = saveInvite({ invites, guests, newId })
    expect(await save({ id: null, draft: { ...draft, people: [] } })).toEqual({
      ok: false,
      error: 'invalid-input',
    })
    expect(await save({ id: 'missing', draft })).toEqual({ ok: false, error: 'not-found' })
  })
})

describe('deleteInvite', () => {
  it('removes the invite and its people', async () => {
    await saveInvite({ invites, guests, newId })({ id: null, draft })
    expect(await deleteInvite({ invites, guests })('id-1')).toEqual({ ok: true, value: undefined })
    expect(await invites.list()).toEqual([])
    expect(await guests.list()).toEqual([])
    expect(await deleteInvite({ invites, guests })('id-1')).toEqual({
      ok: false,
      error: 'not-found',
    })
  })
})
