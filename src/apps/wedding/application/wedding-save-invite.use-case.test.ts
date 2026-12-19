import { beforeEach, describe, expect, it } from 'vitest'
import type { Guest, Invite, PersonDraft } from '../domain/wedding-invite.entity'
import { createMemoryRowRepository } from './wedding-row.memory-repository'
import { deleteInvite, saveInvite } from './wedding-save-invite.use-case'

const person = (name: string, overrides: Partial<PersonDraft> = {}): PersonDraft => ({
  name,
  attendsChurch: true,
  attendsDinner: true,
  rsvp: 'yes',
  ...overrides,
})

const draft = {
  name: 'Sample family',
  dietary: ['halal' as const],
  dietaryOther: null,
  notes: null,
  people: [person('Ana'), person('Ben')],
}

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
        people: [person('Ana'), person('Ben', { attendsDinner: false, rsvp: 'maybe' })],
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
        rsvp: 'yes',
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
        rsvp: 'maybe',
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
      draft: { ...draft, people: [person('Ana Rivera')] },
    })
    expect(await guests.list()).toEqual([{ ...ana, name: 'Ana Rivera', tableId: 't1', seatedAt }])
  })

  it('unseats only the person who says No, and keeps their code', async () => {
    await saveInvite({ invites, guests, newId })({ id: null, draft })
    const ana = (await guests.findById('id-2')) as Guest
    const ben = (await guests.findById('id-3')) as Guest
    await guests.save({ ...ana, tableId: 't1', seatedAt: new Date(), code: 'Ana1234' })
    await guests.save({ ...ben, tableId: 't1', seatedAt: new Date() })
    await saveInvite({ invites, guests, newId })({
      id: 'id-1',
      draft: { ...draft, people: [person('Ana', { rsvp: 'no' }), person('Ben')] },
    })
    expect(await guests.findById('id-2')).toMatchObject({ tableId: null, code: 'Ana1234' })
    expect((await guests.findById('id-3'))?.tableId).toBe('t1')
  })

  it('drops the check-back month when a maybe changes', async () => {
    await saveInvite({ invites, guests, newId })({ id: null, draft })
    const ana = (await guests.findById('id-2')) as Guest
    await guests.save({ ...ana, rsvp: 'maybe', checkBackOn: '2027-06-01' })
    const save = saveInvite({ invites, guests, newId })
    await save({
      id: 'id-1',
      draft: { ...draft, people: [person('Ana', { rsvp: 'maybe' }), person('Ben')] },
    })
    expect((await guests.findById('id-2'))?.checkBackOn).toBe('2027-06-01')
    await save({ id: 'id-1', draft })
    expect((await guests.findById('id-2'))?.checkBackOn).toBeNull()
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
