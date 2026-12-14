import { beforeEach, describe, expect, it } from 'vitest'
import type { Guest, Invite } from '../domain/wedding-invite.entity'
import { createMemoryRowRepository } from './wedding-row.memory-repository'
import { deleteInvite, saveInvite } from './wedding-save-invite.use-case'

const draft = {
  name: 'Sample family',
  attendsChurch: true,
  attendsDinner: true,
  rsvp: 'yes' as const,
  dietary: [],
  dietaryOther: null,
  notes: null,
  guestNames: ['Ana', 'Ben'],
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
  it('adds an invite with a guest for each name', async () => {
    const result = await saveInvite({ invites, guests, newId })({ id: null, draft })
    expect(result).toMatchObject({ ok: true, value: { id: 'id-1', name: 'Sample family' } })
    expect(await sortedGuests()).toMatchObject([
      { id: 'id-2', inviteId: 'id-1', name: 'Ana', position: 0, tableId: null },
      { id: 'id-3', inviteId: 'id-1', name: 'Ben', position: 1, tableId: null },
    ])
  })

  it('keeps seats when names change and removes people taken off', async () => {
    await saveInvite({ invites, guests, newId })({ id: null, draft })
    const seatedAt = new Date(2030, 0, 1)
    const ana = (await guests.findById('id-2')) as Guest
    await guests.save({ ...ana, tableId: 't1', seatedAt })
    await saveInvite({ invites, guests, newId })({
      id: 'id-1',
      draft: { ...draft, guestNames: ['Ana Rivera'] },
    })
    expect(await guests.list()).toEqual([{ ...ana, name: 'Ana Rivera', tableId: 't1', seatedAt }])
  })

  it('unseats everyone when the invite says No or skips dinner', async () => {
    await saveInvite({ invites, guests, newId })({ id: null, draft })
    const ana = (await guests.findById('id-2')) as Guest
    await guests.save({ ...ana, tableId: 't1', seatedAt: new Date() })
    await saveInvite({ invites, guests, newId })({ id: 'id-1', draft: { ...draft, rsvp: 'no' } })
    expect((await guests.findById('id-2'))?.tableId).toBeNull()
  })

  it('refuses bad input and an unknown invite', async () => {
    const save = saveInvite({ invites, guests, newId })
    expect(await save({ id: null, draft: { ...draft, guestNames: [] } })).toEqual({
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
