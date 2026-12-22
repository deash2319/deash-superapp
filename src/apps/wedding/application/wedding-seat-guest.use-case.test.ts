import { beforeEach, describe, expect, it } from 'vitest'
import { NEW_GUEST_FIELDS, type Guest, type Invite } from '../domain/wedding-invite.entity'
import type { Table } from '../domain/wedding-table.entity'
import { createMemoryRowRepository } from './wedding-row.memory-repository'
import { seatGuest } from './wedding-seat-guest.use-case'

const invite = (id: string): Invite => ({ id, name: id, notes: null })

const guest = (
  id: string,
  inviteId: string,
  tableId: string | null = null,
  overrides: Partial<Guest> = {},
): Guest => ({
  ...NEW_GUEST_FIELDS,
  dietary: [],
  id,
  inviteId,
  name: id,
  position: 0,
  churchRsvp: 'yes',
  dinnerRsvp: 'yes',
  tableId,
  seatedAt: tableId ? new Date(2030, 0, 1) : null,
  ...overrides,
})

const now = new Date(2030, 4, 1, 12)
let seat: ReturnType<typeof seatGuest>
let guests: ReturnType<typeof createMemoryRowRepository<Guest>>

beforeEach(() => {
  guests = createMemoryRowRepository([
    guest('ana', 'family'),
    guest('sat', 'family', 'small'),
    guest('no', 'declined', null, { dinnerRsvp: 'no' }),
  ])
  seat = seatGuest({
    invites: createMemoryRowRepository([invite('family'), invite('declined')]),
    guests,
    tables: createMemoryRowRepository<Table>([
      { id: 'big', name: 'Big', seats: 6, position: 0 },
      { id: 'small', name: 'Small', seats: 1, position: 1 },
    ]),
    now: () => now,
  })
})

describe('seatGuest', () => {
  it('seats a dinner guest and notes when', async () => {
    expect(await seat({ guestId: 'ana', tableId: 'big' })).toMatchObject({
      ok: true,
      value: { tableId: 'big', seatedAt: now },
    })
  })

  it('keeps a guest where they are when picked again', async () => {
    const result = await seat({ guestId: 'sat', tableId: 'small' })
    expect(result).toMatchObject({ ok: true, value: { seatedAt: new Date(2030, 0, 1) } })
  })

  it('refuses a full table, a guest not at dinner and unknown rows', async () => {
    expect(await seat({ guestId: 'ana', tableId: 'small' })).toEqual({
      ok: false,
      error: 'table-full',
    })
    expect(await seat({ guestId: 'no', tableId: 'big' })).toEqual({
      ok: false,
      error: 'not-at-dinner',
    })
    expect(await seat({ guestId: 'ana', tableId: 'gone' })).toEqual({
      ok: false,
      error: 'not-found',
    })
    expect(await seat({ guestId: 'gone', tableId: 'big' })).toEqual({
      ok: false,
      error: 'not-found',
    })
  })

  it('unseats a guest', async () => {
    await seat({ guestId: 'sat', tableId: null })
    expect(await guests.findById('sat')).toMatchObject({ tableId: null, seatedAt: null })
  })
})
