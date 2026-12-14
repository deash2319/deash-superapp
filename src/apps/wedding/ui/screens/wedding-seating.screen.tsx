'use client'

import { PencilIcon } from 'lucide-react'
import Link from 'next/link'
import { useState } from 'react'
import { Button } from '@/lib/ui/button'
import { Sheet } from '@/lib/ui/sheet'
import { EmptyState } from '@/lib/ui/states'
import type { Guest } from '../../domain/wedding-invite.entity'
import { seatingCounts, unseatedGuests } from '../../domain/wedding-summary.entity'
import { guestsAt, seatsLabel } from '../../domain/wedding-table.entity'
import { WeddingAddLink } from '../components/wedding-add-button.component'
import { WeddingPageHeader } from '../components/wedding-page-header.component'
import { WeddingSummaryBand } from '../components/wedding-summary-band.component'
import { useWeddingStore } from '../hooks/use-wedding-store.hook'

/** Picks a table for one guest; full tables can't be picked. */
const SeatSheet = ({ guest, onClose }: { guest: Guest | null; onClose: () => void }) => {
  const { data, run } = useWeddingStore()
  const seat = async (tableId: string, tableName: string) => {
    if (!guest) return
    const seated = await run(
      (app) => app.seatGuest({ guestId: guest.id, tableId }),
      `${guest.name} is at ${tableName}`,
    )
    if (seated) onClose()
  }
  return (
    <Sheet
      title={guest ? `Seat ${guest.name}` : 'Seat a guest'}
      open={guest !== null}
      onOpenChange={(open) => !open && onClose()}
    >
      {data.tables.length === 0 ? (
        <p className="type-caption">Add a table first.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {data.tables.map((table) => {
            const seated = guestsAt(table.id, data.guests).length
            const isFull = seated >= table.seats
            return (
              <li key={table.id}>
                <Button
                  variant="secondary"
                  size="block"
                  disabled={isFull}
                  onClick={() => void seat(table.id, table.name)}
                  className="justify-between rounded-xl"
                >
                  <span>{table.name}</span>
                  <span className="text-sm font-normal">
                    {isFull ? 'Full' : seatsLabel(seated, table.seats)}
                  </span>
                </Button>
              </li>
            )
          })}
        </ul>
      )}
    </Sheet>
  )
}

/** Dinner tables with who sits where, and the guests still to seat. */
export const WeddingSeatingScreen = () => {
  const { data } = useWeddingStore()
  const [seating, setSeating] = useState<Guest | null>(null)
  const counts = seatingCounts(data.invites, data.guests, data.tables)
  const unseated = unseatedGuests(data.invites, data.guests)

  return (
    <main className="flex flex-1 flex-col">
      <WeddingPageHeader
        kicker="Dinner"
        title="Seating"
        action={<WeddingAddLink href="/wedding/seating/new">+ Add table</WeddingAddLink>}
      />
      <div className="flex flex-col px-6">
        {data.tables.length === 0 ? (
          <EmptyState title="No tables yet" message="Add a table to start seating guests." />
        ) : (
          <ul aria-label="Tables" className="flex flex-col">
            {data.tables.map((table) => {
              const seated = guestsAt(table.id, data.guests)
              return (
                <li key={table.id} className="flex items-center gap-3 border-b py-2">
                  <div className="min-w-0 flex-1">
                    <h2 className="wedding-display text-[21px] font-semibold">{table.name}</h2>
                    <p className="text-[13px] leading-normal text-muted-foreground">
                      {seated.length > 0
                        ? seated.map((guest) => guest.name).join(', ')
                        : 'No one yet'}
                    </p>
                    <p className="text-[13px] leading-normal text-muted-foreground">
                      {seatsLabel(seated.length, table.seats)}
                    </p>
                  </div>
                  <Link
                    href={`/wedding/seating/${table.id}`}
                    aria-label={`Edit ${table.name}`}
                    className="grid size-11 shrink-0 place-items-center text-primary"
                  >
                    <PencilIcon aria-hidden className="size-5" />
                  </Link>
                </li>
              )
            })}
          </ul>
        )}
        {unseated.length > 0 && (
          <section aria-labelledby="not-seated">
            <h2
              id="not-seated"
              className="mt-4 mb-2 text-xs tracking-[0.16em] text-muted-foreground uppercase"
            >
              {`Not seated yet · ${unseated.length}`}
            </h2>
            <ul className="flex flex-wrap gap-2 pb-4">
              {unseated.map((guest) => (
                <li key={guest.id}>
                  <button
                    type="button"
                    onClick={() => setSeating(guest)}
                    className="min-h-11 rounded-full border border-dashed border-primary px-4 text-sm font-medium"
                  >
                    {guest.name}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
      <SeatSheet guest={seating} onClose={() => setSeating(null)} />
      <WeddingSummaryBand
        label="Seating totals"
        items={[
          { value: counts.seated, label: 'Seated' },
          { value: counts.toSeat, label: 'To seat' },
          { value: counts.tables, label: 'Tables' },
        ]}
      />
    </main>
  )
}
