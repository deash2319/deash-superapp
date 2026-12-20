'use client'

import Link from 'next/link'
import { useState } from 'react'
import { EmptyState } from '@/lib/ui/states'
import { cn } from '@/lib/utils'
import { RSVP_LABELS } from '../../domain/wedding.constants'
import {
  dietaryText,
  GUEST_FILTER_LABELS,
  GUEST_FILTERS,
  guestsOf,
  isNotInviting,
  matchesFilter,
  type Guest,
  type GuestFilter,
  type Invite,
  type PersonDraft,
} from '../../domain/wedding-invite.entity'
import { formatMonth } from '../../domain/wedding-rsvp.entity'
import { guestCounts } from '../../domain/wedding-summary.entity'
import { WeddingAddLink } from '../components/wedding-add-button.component'
import { WeddingGuestViews } from '../components/wedding-guest-views.component'
import { WeddingPersonAnswers } from '../components/wedding-person-answers.component'
import { WeddingPageHeader } from '../components/wedding-page-header.component'
import { WeddingSummaryBand } from '../components/wedding-summary-band.component'
import { useWeddingStore } from '../hooks/use-wedding-store.hook'

/** The group's answer when everyone invited agrees; "Mixed" when they don't. */
const groupAnswer = (people: readonly Guest[]) => {
  const invited = people.filter((guest) => !isNotInviting(guest))
  if (invited.length === 0) return { label: 'Not inviting', rsvp: null }
  const answers = new Set(invited.map((guest) => guest.rsvp))
  if (answers.size > 1) return { label: 'Mixed', rsvp: null }
  const rsvp = invited[0]?.rsvp ?? 'waiting'
  return { label: RSVP_LABELS[rsvp], rsvp }
}

const RsvpPill = ({ people }: { people: readonly Guest[] }) => {
  const { label, rsvp } = groupAnswer(people)
  return (
    <span
      className={cn(
        'min-w-[68px] shrink-0 rounded-full border border-muted-foreground px-2 py-1.5 text-center text-xs font-semibold text-muted-foreground',
        rsvp === 'yes' && 'border-primary bg-primary text-primary-foreground',
        rsvp === 'no' && 'border-(--wedding-earth) bg-(--wedding-earth) text-white',
      )}
    >
      {label}
    </span>
  )
}

/** "May · Maybe (June 2027)", one per person under the group's name. */
const personAnswerText = (guest: Guest) => {
  if (isNotInviting(guest)) return `${guest.name} · Not inviting`
  const month =
    guest.rsvp === 'maybe' && guest.checkBackOn ? ` (${formatMonth(guest.checkBackOn)})` : ''
  return `${guest.name} · ${RSVP_LABELS[guest.rsvp]}${month}`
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

/** Where the group is invited, in words for screen readers. */
const comingToText = (people: readonly Guest[]) => {
  const church = people.some((guest) => guest.attendsChurch)
  const dinner = people.some((guest) => guest.attendsDinner)
  if (church && dinner) return 'Church and dinner'
  if (church) return 'Church only'
  if (dinner) return 'Dinner only'
  return 'Not invited to either'
}

type GuestRowProps = { invite: Invite; people: Guest[]; isOpen: boolean; onToggle: () => void }

const GuestRow = ({ invite, people, isOpen, onToggle }: GuestRowProps) => {
  const dietary = people[0] ? dietaryText(people[0]) : null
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
          <span className="flex flex-col text-xs text-muted-foreground">
            {people.map((guest) => (
              <span key={guest.id}>{personAnswerText(guest)}</span>
            ))}
          </span>
        )}
        {people.length === 1 && people[0]?.rsvp === 'maybe' && people[0].checkBackOn && (
          <span className="text-xs text-muted-foreground">{personAnswerText(people[0])}</span>
        )}
        {dietary && <span className="text-xs font-semibold text-(--wedding-earth)">{dietary}</span>}
      </span>
      <span className="sr-only">{comingToText(people)}</span>
      <span className="flex gap-1">
        <Badge on={people.some((guest) => guest.attendsChurch)} letter="C" />
        <Badge on={people.some((guest) => guest.attendsDinner)} letter="D" />
      </span>
      <RsvpPill people={people} />
    </button>
  )
}

type QuickEditProps = { invite: Invite; people: Guest[] }

/** Each person's parts and RSVP change straight away from the list; the rest is on Edit. */
const QuickEdit = ({ invite, people }: QuickEditProps) => {
  const { run } = useWeddingStore()
  const change = (index: number, changes: Partial<Omit<PersonDraft, 'name'>>) =>
    void run((app) =>
      app.saveInvite({
        id: invite.id,
        draft: {
          name: invite.name,
          notes: invite.notes,
          dietary: people[0]?.dietary ?? [],
          dietaryOther: people[0]?.dietaryOther ?? null,
          people: people.map((guest, at) => ({
            name: guest.name,
            attendsChurch: guest.attendsChurch,
            attendsDinner: guest.attendsDinner,
            rsvp: guest.rsvp,
            ...(at === index ? changes : {}),
          })),
        },
      }),
    )
  const dietary = people[0] ? dietaryText(people[0]) : null
  return (
    <div id={`guest-${invite.id}`} className="pb-3.5">
      <ul className="flex flex-col gap-3">
        {people.map((guest, index) => (
          <li key={guest.id} className="flex flex-col gap-1.5">
            <p className="text-sm font-semibold">{guest.name}</p>
            <WeddingPersonAnswers
              label={guest.name}
              person={guest}
              checkBackOn={guest.checkBackOn}
              onChange={(changes) => change(index, changes)}
            />
          </li>
        ))}
      </ul>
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

/** Everyone on the list by group, with what they are invited to and how they answered. */
export const WeddingGuestsScreen = () => {
  const { data } = useWeddingStore()
  const [filter, setFilter] = useState<GuestFilter>('all')
  const [openId, setOpenId] = useState<string | null>(null)
  const counts = guestCounts(data.invites, data.guests)
  const peopleOf = (invite: Invite) => guestsOf(invite.id, data.guests)
  const filterCount: Record<GuestFilter, number> = {
    all: counts.invited + counts.notInviting,
    church: counts.church,
    dinner: counts.dinner,
    'not-inviting': counts.notInviting,
  }
  const shown = data.invites.filter((invite) => matchesFilter(peopleOf(invite), filter))

  return (
    <main className="flex flex-1 flex-col">
      <WeddingPageHeader
        kicker="Our wedding"
        title="Guest list"
        action={<WeddingAddLink href="/wedding/guests/new">+ Add guest</WeddingAddLink>}
      />
      <WeddingGuestViews current="/wedding/guests" />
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
              {`RSVPs: ${counts.yes} yes · ${counts.no} no · ${counts.maybe} maybe · ${counts.waiting} waiting`}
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
