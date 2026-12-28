'use client'

import { useState } from 'react'
import type { Guest } from '../../domain/wedding-invite.entity'
import { seatingCounts, unseatedGuests } from '../../domain/wedding-summary.entity'
import { useWeddingStore } from './use-wedding-store.hook'

/**
 * Everything Seating shows and does (ADR-0021): the totals, who is not seated yet, the guest
 * picked to seat, and seating them. The phone's sheet and the desktop's table cards both seat
 * through `seat`.
 */
export const useWeddingSeating = () => {
  const { data, run } = useWeddingStore()
  const [seating, setSeating] = useState<Guest | null>(null)
  const counts = seatingCounts(data.invites, data.guests, data.tables)
  const unseated = unseatedGuests(data.invites, data.guests)

  /** Seats one guest at a table; true when it worked. */
  const seat = (guest: Guest, tableId: string, tableName: string) =>
    run((app) => app.seatGuest({ guestId: guest.id, tableId }), `${guest.name} is at ${tableName}`)

  return { data, seating, setSeating, counts, unseated, seat }
}

export type WeddingSeating = ReturnType<typeof useWeddingSeating>
