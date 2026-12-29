'use client'

import { ArrowDownIcon, ArrowUpIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useState } from 'react'
import { Card } from '@/lib/ui/card'
import type { Guest } from '../../domain/wedding-invite.entity'
import { WAITLIST_REPLY_DAYS } from '../../domain/wedding.constants'

/** The waitlist shows this many until "Show all". */
const COLLAPSED = 3

type WaitlistProps = {
  /** Everyone on the dinner waitlist, in its order (`waitlistOf`). */
  waitlist: readonly Guest[]
  /** A word or two on who they are, like their first group. */
  describe: (guest: Guest) => string | null
  /** Seats still free under the dinner limit; null with no limit set. */
  seatsFree: number | null
  onInvite: (guest: Guest) => void
  /** The whole waitlist in its new order. */
  onReorder: (ids: string[]) => void
  /** Makes everyone left on it church only. */
  onClose: () => void
  /** Replaces the phone's side margins, for the desktop layout (ADR-0021). */
  className?: string
}

type Asking = { kind: 'invite'; guest: Guest } | { kind: 'close' } | null

const ROUND =
  'grid size-11 shrink-0 place-items-center rounded-full border border-input text-muted-foreground disabled:opacity-40'

/**
 * The dinner waitlist in its order (ADR-0020). People on it are held: their code opens nothing
 * until they're invited. Invite moves the next person in with 14 days to reply; the app sends
 * nothing. Close makes everyone left church only. Hidden when nobody is on it.
 */
export const WeddingWaitlist = ({
  waitlist,
  describe,
  seatsFree,
  onInvite,
  onReorder,
  onClose,
  className,
}: WaitlistProps) => {
  const [showAll, setShowAll] = useState(false)
  const [asking, setAsking] = useState<Asking>(null)
  if (waitlist.length === 0) return null
  const shown = showAll ? waitlist : waitlist.slice(0, COLLAPSED)
  const ids = waitlist.map((guest) => guest.id)

  const move = (index: number, by: -1 | 1) => {
    const next = [...ids]
    const [moved] = next.splice(index, 1)
    if (moved === undefined) return
    next.splice(index + by, 0, moved)
    onReorder(next)
  }
  const invite = (guest: Guest) =>
    seatsFree === 0 ? setAsking({ kind: 'invite', guest }) : onInvite(guest)

  return (
    <Card
      as="section"
      aria-label="Waitlist"
      className={cn('mx-6 mt-3 rounded-[18px] border border-input px-4 pt-3.5 pb-3', className)}
    >
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="wedding-display text-[22px] leading-tight font-semibold">{`Waitlist · ${waitlist.length}`}</h2>
        <p className="text-sm text-muted-foreground">
          {seatsFree === null
            ? 'Set the dinner limit to see free seats.'
            : seatsFree === 0
              ? 'No seats free'
              : `${seatsFree} ${seatsFree === 1 ? 'seat' : 'seats'} free`}
        </p>
      </div>
      <ol className="mt-2 flex flex-col">
        {shown.map((guest, index) => {
          const detail = describe(guest)
          return (
            <li key={guest.id} className="flex min-h-14 items-center gap-2 border-b py-1">
              <span className="w-5 shrink-0 text-sm text-muted-foreground">{index + 1}</span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate font-semibold">{guest.name}</span>
                {detail && <span className="truncate text-xs text-muted-foreground">{detail}</span>}
              </span>
              <button
                type="button"
                aria-label={`Move ${guest.name} up`}
                disabled={index === 0}
                onClick={() => move(index, -1)}
                className={ROUND}
              >
                <ArrowUpIcon aria-hidden className="size-4" />
              </button>
              <button
                type="button"
                aria-label={`Move ${guest.name} down`}
                disabled={index === waitlist.length - 1}
                onClick={() => move(index, 1)}
                className={ROUND}
              >
                <ArrowDownIcon aria-hidden className="size-4" />
              </button>
              <button
                type="button"
                aria-label={`Invite ${guest.name}`}
                onClick={() => invite(guest)}
                className="h-11 shrink-0 rounded-full border border-primary px-3 text-sm font-semibold text-primary"
              >
                Invite
              </button>
            </li>
          )
        })}
      </ol>
      {waitlist.length > COLLAPSED && (
        <button
          type="button"
          aria-expanded={showAll}
          onClick={() => setShowAll(!showAll)}
          className="h-11 text-sm font-semibold text-(--wedding-link) underline underline-offset-4"
        >
          {showAll ? 'Show fewer' : `Show all ${waitlist.length}`}
        </button>
      )}
      <p className="mt-1 text-xs text-muted-foreground">
        {`Invite gives them ${WAITLIST_REPLY_DAYS} days to reply. You still send the message yourself.`}
      </p>
      {asking ? (
        <div role="alert" className="mt-3 flex flex-col gap-2 rounded-xl border p-3">
          <p className="text-sm">
            {asking.kind === 'invite'
              ? `Dinner is full. Invite ${asking.guest.name} anyway?`
              : `Make the ${waitlist.length} ${waitlist.length === 1 ? 'person' : 'people'} left church only?`}
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                if (asking.kind === 'invite') onInvite(asking.guest)
                else onClose()
                setAsking(null)
              }}
              className="h-11 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground"
            >
              {asking.kind === 'invite' ? 'Invite anyway' : 'Make church only'}
            </button>
            <button
              type="button"
              onClick={() => setAsking(null)}
              className="h-11 rounded-full px-4 text-sm font-medium text-muted-foreground"
            >
              Not now
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setAsking({ kind: 'close' })}
          className="mt-1 h-11 text-sm font-semibold text-(--wedding-earth) underline underline-offset-4"
        >
          Close the waitlist
        </button>
      )}
    </Card>
  )
}
