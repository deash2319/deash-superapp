'use client'

import Link from 'next/link'
import { useState } from 'react'
import { EmptyState } from '@/lib/ui/states'
import { cn } from '@/lib/utils'
import { RSVP_LABELS, type Rsvp } from '../../domain/wedding.constants'
import {
  dietaryText,
  GUEST_FILTER_LABELS,
  GUEST_FILTERS,
  guestsOf,
  isNotInviting,
  matchesFilter,
  type GuestFilter,
  type Invite,
} from '../../domain/wedding-invite.entity'
import { guestCounts } from '../../domain/wedding-summary.entity'
import { WeddingAddLink } from '../components/wedding-add-button.component'
import { WeddingChoice, WeddingChoiceGroup } from '../components/wedding-choice.component'
import { WeddingPageHeader } from '../components/wedding-page-header.component'
import { WeddingSummaryBand } from '../components/wedding-summary-band.component'
import { useWeddingStore } from '../hooks/use-wedding-store.hook'

const RsvpPill = ({ invite }: { invite: Invite }) => {
  const notInviting = isNotInviting(invite)
  return (
    <span
      className={cn(
        'min-w-[68px] shrink-0 rounded-full border border-muted-foreground px-2 py-1.5 text-center text-xs font-semibold text-muted-foreground',
        !notInviting &&
          invite.rsvp === 'yes' &&
          'border-primary bg-primary text-primary-foreground',
        !notInviting &&
          invite.rsvp === 'no' &&
          'border-(--wedding-earth) bg-(--wedding-earth) text-white',
      )}
    >
      {notInviting ? 'Not inviting' : RSVP_LABELS[invite.rsvp]}
    </span>
  )
}

const Badge = ({ on, letter }: { on: boolean; letter: string }) => (
  <span
    aria-hidden
    className={cn(
      'grid size-[26px] place-items-center rounded-lg border border-input text-xs font-bold text-muted-foreground',
      on && 'border-primary bg-primary text-primary-foreground',
    )}
  >
    {letter}
  </span>
)

/** Where they are invited, in words for screen readers. */
const comingToText = (invite: Invite) => {
  if (invite.attendsChurch && invite.attendsDinner) return 'Church and dinner'
  if (invite.attendsChurch) return 'Church only'
  if (invite.attendsDinner) return 'Dinner only'
  return 'Not invited to either'
}

type GuestRowProps = { invite: Invite; people: string[]; isOpen: boolean; onToggle: () => void }

const GuestRow = ({ invite, people, isOpen, onToggle }: GuestRowProps) => {
  const dietary = dietaryText(invite)
  return (
    <button
      type="button"
      aria-expanded={isOpen}
      aria-controls={isOpen ? `guest-${invite.id}` : undefined}
      onClick={onToggle}
      className="flex min-h-16 w-full items-center gap-3 py-2 text-left"
    >
      <span
        aria-hidden
        className="wedding-display grid size-10 shrink-0 place-items-center rounded-full bg-secondary text-xl font-semibold"
      >
        {invite.name.trim().charAt(0).toUpperCase()}
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="wedding-display text-[21px] leading-tight font-semibold">
          {invite.name}
        </span>
        {people.length > 1 && (
          <span className="truncate text-xs text-muted-foreground">{people.join(', ')}</span>
        )}
        {dietary && <span className="text-xs font-semibold text-(--wedding-earth)">{dietary}</span>}
      </span>
      <span className="sr-only">{comingToText(invite)}</span>
      <span className="flex gap-1">
        <Badge on={invite.attendsChurch} letter="C" />
        <Badge on={invite.attendsDinner} letter="D" />
      </span>
      <RsvpPill invite={invite} />
    </button>
  )
}

type QuickEditProps = { invite: Invite; people: string[] }

/** Coming to and RSVP change straight away from the list; the rest is on the guest's page. */
const QuickEdit = ({ invite, people }: QuickEditProps) => {
  const { run } = useWeddingStore()
  const change = (changes: Partial<Pick<Invite, 'attendsChurch' | 'attendsDinner' | 'rsvp'>>) =>
    void run((app) =>
      app.saveInvite({ id: invite.id, draft: { ...invite, ...changes, guestNames: people } }),
    )
  const dietary = dietaryText(invite)
  return (
    <div id={`guest-${invite.id}`} className="pb-3.5">
      <WeddingChoiceGroup label="Coming to">
        <WeddingChoice
          pressed={invite.attendsChurch}
          onClick={() => change({ attendsChurch: !invite.attendsChurch })}
        >
          Church
        </WeddingChoice>
        <WeddingChoice
          pressed={invite.attendsDinner}
          onClick={() => change({ attendsDinner: !invite.attendsDinner })}
        >
          Dinner
        </WeddingChoice>
      </WeddingChoiceGroup>
      <WeddingChoiceGroup label="RSVP">
        {(['yes', 'no', 'waiting'] as const satisfies readonly Rsvp[]).map((rsvp) => (
          <WeddingChoice
            key={rsvp}
            pressed={invite.rsvp === rsvp}
            tone={rsvp === 'no' ? 'earth' : 'sage'}
            onClick={() => change({ rsvp })}
          >
            {RSVP_LABELS[rsvp]}
          </WeddingChoice>
        ))}
      </WeddingChoiceGroup>
      <p className="mt-4 mb-1.5 text-[11px] tracking-[0.12em] text-muted-foreground uppercase">
        Dietary needs
      </p>
      <p className="flex min-h-11 items-center rounded-xl border border-input bg-background px-3 text-sm">
        {dietary ?? 'None'}
      </p>
      {invite.notes && <p className="mt-3 text-sm text-muted-foreground">{invite.notes}</p>}
      <Link
        href={`/wedding/guests/${invite.id}`}
        className="mt-3 inline-flex h-11 items-center text-sm font-semibold text-(--wedding-link) underline underline-offset-4"
      >
        Edit {invite.name}
      </Link>
    </div>
  )
}

/** Everyone on the list by invite, with what they are invited to and how they answered. */
export const WeddingGuestsScreen = () => {
  const { data } = useWeddingStore()
  const [filter, setFilter] = useState<GuestFilter>('all')
  const [openId, setOpenId] = useState<string | null>(null)
  const counts = guestCounts(data.invites, data.guests)
  const peopleOf = (invite: Invite) => guestsOf(invite.id, data.guests).map((guest) => guest.name)
  const filterCount: Record<GuestFilter, number> = {
    all: data.guests.length,
    church: counts.church,
    dinner: counts.dinner,
    'not-inviting': counts.notInviting,
  }
  const shown = data.invites.filter((invite) => matchesFilter(invite, filter))

  return (
    <main className="flex flex-1 flex-col">
      <WeddingPageHeader
        kicker="Our wedding"
        title="Guest list"
        action={<WeddingAddLink href="/wedding/guests/new">+ Add guest</WeddingAddLink>}
      />
      <div
        role="group"
        aria-label="Show"
        className="flex gap-3.5 overflow-x-auto border-b px-6 pt-1"
      >
        {GUEST_FILTERS.map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={filter === option}
            onClick={() => setFilter(option)}
            className="min-h-11 border-b-2 border-transparent py-3 text-sm font-medium whitespace-nowrap text-muted-foreground aria-pressed:border-primary aria-pressed:text-foreground"
          >
            {`${GUEST_FILTER_LABELS[option]} ${filterCount[option]}`}
          </button>
        ))}
      </div>
      <div className="flex flex-col px-6">
        {data.invites.length === 0 ? (
          <EmptyState
            title="No guests yet"
            message="Add a guest, couple or family to start the list."
          />
        ) : (
          <>
            <p className="pt-3 pb-1.5 text-[13px] text-muted-foreground">
              {`RSVPs: ${counts.yes} yes · ${counts.no} no · ${counts.waiting} waiting`}
            </p>
            {shown.length === 0 && (
              <p className="py-6 text-center text-sm text-muted-foreground">No one here yet.</p>
            )}
            <ul className="flex flex-col">
              {shown.map((invite) => {
                const isOpen = openId === invite.id
                const people = peopleOf(invite)
                return (
                  <li
                    key={invite.id}
                    className={cn(
                      'border-b',
                      isOpen && 'my-2 rounded-[18px] border border-input bg-card px-3.5 pt-1',
                    )}
                  >
                    <GuestRow
                      invite={invite}
                      people={people}
                      isOpen={isOpen}
                      onToggle={() => setOpenId(isOpen ? null : invite.id)}
                    />
                    {isOpen && <QuickEdit invite={invite} people={people} />}
                  </li>
                )
              })}
            </ul>
          </>
        )}
      </div>
      <WeddingSummaryBand
        label="Guest totals"
        items={[
          { value: counts.church, label: 'At church' },
          { value: counts.dinner, label: 'At dinner' },
          { value: counts.notInviting, label: 'Not inviting' },
        ]}
      />
    </main>
  )
}
