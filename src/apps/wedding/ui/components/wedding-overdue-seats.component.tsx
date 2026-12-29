'use client'

import { Card } from '@/lib/ui/card'
import type { Guest } from '../../domain/wedding-invite.entity'
import { cn } from '@/lib/utils'

type OverdueSeatsProps = {
  /** People in for dinner who haven't said yes or no by their reply-by date (`overdueForDinner`). */
  overdue: readonly Guest[]
  /** Saves dinner Yes: the seat is theirs. */
  onKeep: (guest: Guest) => void
  /** Saves dinner No: the seat goes back. */
  onRelease: (guest: Guest) => void
  /** Replaces the phone's side margins, for the desktop layout (ADR-0021). */
  className?: string
}

/**
 * Dinner maybes and no-replies past their reply-by date, so Deon keeps or releases each seat;
 * nothing is released by itself (ADR-0020). Neither button touches the church answer. Hidden
 * when nobody is overdue.
 */
export const WeddingOverdueSeats = ({
  overdue,
  onKeep,
  onRelease,
  className,
}: OverdueSeatsProps) => {
  if (overdue.length === 0) return null
  return (
    <Card
      as="section"
      aria-label="Past their reply-by date"
      className={cn(
        'mx-6 mt-3 rounded-[18px] border border-(--wedding-due) px-4 pt-3.5 pb-3',
        className,
      )}
    >
      <h2 className="wedding-display text-[22px] leading-tight font-semibold">{`Past their reply-by date · ${overdue.length}`}</h2>
      <ul className="mt-2 flex flex-col">
        {overdue.map((guest) => (
          <li
            key={guest.id}
            className="flex min-h-14 items-center gap-2 border-b py-1 last:border-0"
          >
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="truncate font-semibold">{guest.name}</span>
              <span className="text-xs text-muted-foreground">
                {guest.dinnerRsvp === 'maybe' ? 'Maybe' : 'No reply'}
              </span>
            </span>
            <button
              type="button"
              aria-label={`Keep ${guest.name}'s seat`}
              onClick={() => onKeep(guest)}
              className="h-11 shrink-0 rounded-full border border-primary px-3 text-sm font-semibold text-primary"
            >
              Keep seat
            </button>
            <button
              type="button"
              aria-label={`Release ${guest.name}'s seat`}
              onClick={() => onRelease(guest)}
              className="h-11 shrink-0 rounded-full border border-(--wedding-earth) px-3 text-sm font-semibold text-(--wedding-earth)"
            >
              Release
            </button>
          </li>
        ))}
      </ul>
    </Card>
  )
}
