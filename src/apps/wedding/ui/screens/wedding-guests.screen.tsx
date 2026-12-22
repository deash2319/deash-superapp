'use client'

import Link from 'next/link'
import { useState } from 'react'
import { EmptyState } from '@/lib/ui/states'
import { cn } from '@/lib/utils'
import {
  EVENT_LABELS,
  RSVP_LABELS,
  WEDDING_EVENTS,
  type Rsvp,
  type WeddingEvent,
} from '../../domain/wedding.constants'
import {
  answerFor,
  dietaryText,
  GUEST_FILTER_LABELS,
  GUEST_FILTERS,
  guestsOf,
  isInvitedTo,
  isNotInviting,
  matchesFilter,
  type Guest,
  type GuestFilter,
  type Invite,
  type PersonDraft,
} from '../../domain/wedding-invite.entity'
import { formatMonth } from '../../domain/wedding-rsvp.entity'
import { guestCounts, type EventCounts } from '../../domain/wedding-summary.entity'
import { WeddingAddLink } from '../components/wedding-add-button.component'
import { WeddingGuestViews } from '../components/wedding-guest-views.component'
import { WeddingPersonAnswers } from '../components/wedding-person-answers.component'
import { WeddingPageHeader } from '../components/wedding-page-header.component'
import { WeddingSummaryBand } from '../components/wedding-summary-band.component'
import { useWeddingStore } from '../hooks/use-wedding-store.hook'

/**
 * The group's answer to one event when everyone invited to it agrees; `mixed` when they don't,
 * `none` when nobody in the group is invited to it (ADR-0020).
 */
const groupAnswer = (people: readonly Guest[], event: WeddingEvent): Rsvp | 'mixed' | 'none' => {
  const invited = people.filter((guest) => isInvitedTo(guest, event))
  const answers = new Set(invited.map((guest) => answerFor(guest, event).rsvp))
  if (answers.size === 0) return 'none'
  if (answers.size > 1) return 'mixed'
  return [...answers][0] ?? 'waiting'
}

const answerLabel = (answer: Rsvp | 'mixed' | 'none') =>
  answer === 'mixed' ? 'Mixed' : answer === 'none' ? 'Not invited' : RSVP_LABELS[answer]

const RsvpPill = ({ people, event }: { people: readonly Guest[]; event: WeddingEvent }) => {
  const rsvp = groupAnswer(people, event)
  const label = answerLabel(rsvp)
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

/** "church Yes", "dinner Maybe (June 2027)". */
const eventAnswerText = (guest: Guest, event: WeddingEvent) => {
  const { rsvp, checkBackOn } = answerFor(guest, event)
  const month = rsvp === 'maybe' && checkBackOn ? ` (${formatMonth(checkBackOn)})` : ''
  return `${event} ${RSVP_LABELS[rsvp]}${month}`
}

/** "May · church Yes, dinner Maybe (June 2027)", one per person under the group's name. */
const personAnswerText = (guest: Guest) => {
  if (isNotInviting(guest)) return `${guest.name} · Not inviting`
  const answers = WEDDING_EVENTS.filter((event) => isInvitedTo(guest, event)).map((event) =>
    eventAnswerText(guest, event),
  )
  return `${guest.name} · ${answers.join(', ')}`
}

const hasMaybeMonth = (guest: Guest) =>
  WEDDING_EVENTS.some((event) => {
    const { rsvp, checkBackOn } = answerFor(guest, event)
    return isInvitedTo(guest, event) && rsvp === 'maybe' && checkBackOn !== null
  })

/** C or D, coloured by the group's answer to that event (yes, maybe, no, waiting). */
const Badge = ({ answer, letter }: { answer: Rsvp | 'mixed' | 'none'; letter: string }) => (
  <span
    aria-hidden
    data-answer={answer}
    className={cn(
      'grid size-[26px] place-items-center rounded-lg border border-input text-xs font-bold text-muted-foreground',
      answer === 'yes' && 'border-primary bg-primary text-primary-foreground',
      answer === 'maybe' && 'border-primary bg-secondary text-foreground',
      answer === 'no' && 'border-(--wedding-earth) bg-(--wedding-earth) text-white',
      (answer === 'waiting' || answer === 'mixed') && 'border-muted-foreground text-foreground',
    )}
  >
    {letter}
  </span>
)

/** What the badges say, in words for screen readers: "Church: Yes. Dinner: Not invited." */
const badgesText = (people: readonly Guest[]) =>
  WEDDING_EVENTS.map((event) => `${EVENT_LABELS[event]}: ${answerLabel(groupAnswer(people, event))}.`).join(
    ' ',
  )

type GuestRowProps = {
  invite: Invite
  people: Guest[]
  /** The event picked in the filter, whose answer the pill shows; null under All. */
  event: WeddingEvent | null
  isOpen: boolean
  onToggle: () => void
}

const GuestRow = ({ invite, people, event, isOpen, onToggle }: GuestRowProps) => {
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
        {people.length === 1 && people[0] && hasMaybeMonth(people[0]) && (
          <span className="text-xs text-muted-foreground">{personAnswerText(people[0])}</span>
        )}
        {dietary && <span className="text-xs font-semibold text-(--wedding-earth)">{dietary}</span>}
      </span>
      {event ? (
        <RsvpPill people={people} event={event} />
      ) : (
        <>
          <span className="sr-only">
            {people.every(isNotInviting) ? 'Not invited to either' : badgesText(people)}
          </span>
          <span className="flex gap-1">
            <Badge answer={groupAnswer(people, 'church')} letter="C" />
            <Badge answer={groupAnswer(people, 'dinner')} letter="D" />
          </span>
        </>
      )}
    </button>
  )
}

type QuickEditProps = { invite: Invite; people: Guest[] }

/** Each person's parts and answers change straight away from the list; the rest is on Edit. */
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
            churchRsvp: guest.churchRsvp,
            dinnerRsvp: guest.dinnerRsvp,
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
              checkBack={{ church: guest.churchCheckBackOn, dinner: guest.dinnerCheckBackOn }}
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

/** "Church: 26 yes · 3 maybe · 1 no · 144 waiting". */
const answersLine = (event: WeddingEvent, counts: EventCounts) =>
  `${EVENT_LABELS[event]}: ${counts.yes} yes · ${counts.maybe} maybe · ${counts.no} no · ${counts.waiting} waiting`

const ANSWER_CHIPS: readonly (Rsvp | 'all')[] = ['all', 'yes', 'maybe', 'no', 'waiting']

type AnswerChipsProps = {
  counts: EventCounts
  event: WeddingEvent
  answer: Rsvp | 'all'
  onPick: (answer: Rsvp | 'all') => void
}

/** Under Church or Dinner: narrow to one answer, with how many people gave it. */
const AnswerChips = ({ counts, event, answer, onPick }: AnswerChipsProps) => (
  <div
    role="group"
    aria-label={`${EVENT_LABELS[event]} answers`}
    className="flex gap-2 overflow-x-auto px-6 pt-3"
  >
    {ANSWER_CHIPS.map((option) => (
      <button
        key={option}
        type="button"
        aria-pressed={answer === option}
        onClick={() => onPick(option)}
        className="min-h-9 shrink-0 rounded-full border border-input px-3 text-xs font-semibold whitespace-nowrap text-muted-foreground aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground"
      >
        {`${option === 'all' ? 'All' : RSVP_LABELS[option]} ${option === 'all' ? counts.invited : counts[option]}`}
      </button>
    ))}
  </div>
)

/** Everyone on the list by group, with what they are invited to and how they answered. */
export const WeddingGuestsScreen = () => {
  const { data } = useWeddingStore()
  const [filter, setFilter] = useState<GuestFilter>('all')
  const [answer, setAnswer] = useState<Rsvp | 'all'>('all')
  const [openId, setOpenId] = useState<string | null>(null)
  const counts = guestCounts(data.invites, data.guests)
  const peopleOf = (invite: Invite) => guestsOf(invite.id, data.guests)
  const filterCount: Record<GuestFilter, number> = {
    all: counts.invited + counts.notInviting,
    church: counts.church.invited,
    dinner: counts.dinner.invited,
    'not-inviting': counts.notInviting,
  }
  const event = filter === 'church' || filter === 'dinner' ? filter : null
  const shown = data.invites.filter((invite) =>
    matchesFilter(peopleOf(invite), filter, event ? answer : 'all'),
  )
  const pickFilter = (option: GuestFilter) => {
    setFilter(option)
    setAnswer('all')
  }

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
            onClick={() => pickFilter(option)}
            className="min-h-11 border-b-2 border-transparent py-3 text-sm font-medium whitespace-nowrap text-muted-foreground aria-pressed:border-primary aria-pressed:text-foreground"
          >
            {`${GUEST_FILTER_LABELS[option]} ${filterCount[option]}`}
          </button>
        ))}
      </div>
      {event && (
        <AnswerChips counts={counts[event]} event={event} answer={answer} onPick={setAnswer} />
      )}
      <div className="flex flex-col px-6">
        {data.invites.length === 0 ? (
          <EmptyState
            title="No guests yet"
            message="Add a guest, couple or family to start the list."
          />
        ) : (
          <>
            <p className="flex flex-col pt-3 pb-1.5 text-[13px] text-muted-foreground">
              {WEDDING_EVENTS.map((each) => (
                <span key={each}>{answersLine(each, counts[each])}</span>
              ))}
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
                      event={event}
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
          { value: counts.church.invited, label: 'At church' },
          { value: counts.dinner.invited, label: 'At dinner' },
          { value: counts.notInviting, label: 'Not inviting' },
        ]}
      />
    </main>
  )
}
