import type { Result } from '@/lib/result'
import type { WeddingError } from '../domain/wedding.constants'
import { isSeatable, type Guest } from '../domain/wedding-invite.entity'
import { guestsAt } from '../domain/wedding-table.entity'
import type { Clock } from './wedding.ports'
import type { WeddingRepositories } from './wedding-repositories.repository'

type SeatGuestDeps = Pick<WeddingRepositories, 'invites' | 'guests' | 'tables'> & { now: Clock }

/** Where a guest should sit; `tableId` null takes them back to "Not seated yet". */
export type SeatGuestInput = { guestId: string; tableId: string | null }

/** Seats a dinner guest at a table with a free seat, moves them, or unseats them. */
export const seatGuest =
  ({ invites, guests, tables, now }: SeatGuestDeps) =>
  async ({ guestId, tableId }: SeatGuestInput): Promise<Result<Guest, WeddingError>> => {
    const guest = await guests.findById(guestId)
    if (!guest) return { ok: false, error: 'not-found' }
    if (tableId === null) {
      const unseated = { ...guest, tableId: null, seatedAt: null }
      await guests.save(unseated)
      return { ok: true, value: unseated }
    }
    if (guest.tableId === tableId) return { ok: true, value: guest }

    const [table, invite] = await Promise.all([
      tables.findById(tableId),
      invites.findById(guest.inviteId),
    ])
    if (!table || !invite) return { ok: false, error: 'not-found' }
    if (!isSeatable(invite)) return { ok: false, error: 'not-at-dinner' }
    if (guestsAt(table.id, await guests.list()).length >= table.seats) {
      return { ok: false, error: 'table-full' }
    }
    const seated = { ...guest, tableId: table.id, seatedAt: now() }
    await guests.save(seated)
    return { ok: true, value: seated }
  }
