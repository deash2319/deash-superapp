'use client'

import { useRouter } from 'next/navigation'
import { Fragment, useState } from 'react'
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
  isInvitedTo,
  type Guest,
} from '../../domain/wedding-invite.entity'
import { formatMonth } from '../../domain/wedding-rsvp.entity'
import type { PersonChanges, WeddingGuestList } from '../hooks/use-wedding-guest-list.hook'
import { useWeddingSidePanel } from '../hooks/use-wedding-side-panel.hook'
import { WeddingAddButton } from './wedding-add-button.component'
import { WeddingMissing } from './wedding-form-parts.component'
import { WeddingGuestForm, valuesFor } from './wedding-guest-form.component'
import { WeddingGuestViews } from './wedding-guest-views.component'
import { ANSWER_CHIPS, answersLine } from './wedding-guests-phone.component'
import { WeddingSidePanel } from './wedding-side-panel.component'

const BACK = '/wedding/guests'

const FOCUS = 'outline-none focus-visible:ring-3 focus-visible:ring-ring/50'

const CHIP = cn(
  FOCUS,
  'h-9 shrink-0 rounded-full border border-input px-3.5 text-[13px] font-semibold whitespace-nowrap text-muted-foreground aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground',
)

/** What a Church or Dinner select can say: an answer, or not invited to that event. */
type Choice = Rsvp | 'not-invited'

const CHOICES: readonly Choice[] = ['yes', 'no', 'maybe', 'waiting', 'not-invited']

const choiceLabel = (choice: Choice) =>
  choice === 'not-invited' ? 'Not invited' : RSVP_LABELS[choice]

const choiceOf = (guest: Guest, event: WeddingEvent): Choice =>
  isInvitedTo(guest, event) ? answerFor(guest, event).rsvp : 'not-invited'

/** "Not invited" switches the event off; any answer switches it on with that answer. */
export const changesFor = (event: WeddingEvent, choice: Choice): PersonChanges => {
  const on = choice !== 'not-invited'
  const rsvp: Rsvp = on ? choice : 'waiting'
  return event === 'church'
    ? { attendsChurch: on, ...(on ? { churchRsvp: rsvp } : {}) }
    : { attendsDinner: on, ...(on ? { dinnerRsvp: rsvp } : {}) }
}

const SELECT_TONE: Record<Choice, string> = {
  yes: 'border-primary bg-primary text-primary-foreground',
  no: 'border-(--wedding-earth) bg-(--wedding-earth) text-white',
  maybe: 'border-primary bg-secondary text-foreground',
  waiting: 'border-muted-foreground bg-background text-foreground',
  'not-invited': 'border-transparent bg-transparent text-muted-foreground',
}

type AnswerSelectProps = {
  guest: Guest
  event: WeddingEvent
  disabled: boolean
  onPick: (choice: Choice) => void
}

const AnswerSelect = ({ guest, event, disabled, onPick }: AnswerSelectProps) => {
  const choice = choiceOf(guest, event)
  const { checkBackOn } = answerFor(guest, event)
  return (
    <div className="flex flex-col gap-0.5">
      <select
        aria-label={`${guest.name}, ${event}`}
        value={choice}
        disabled={disabled}
        onChange={(change) => {
          const next = CHOICES.find((each) => each === change.target.value)
          if (next) onPick(next)
        }}
        className={cn(
          FOCUS,
          'h-8.5 w-full rounded-full border px-2 text-[13px] font-semibold disabled:opacity-60',
          SELECT_TONE[choice],
        )}
      >
        {CHOICES.map((each) => (
          <option key={each} value={each}>
            {choiceLabel(each)}
          </option>
        ))}
      </select>
      {choice === 'maybe' && checkBackOn && (
        <span className="px-2 text-xs text-muted-foreground">{`Check back in ${formatMonth(checkBackOn)}`}</span>
      )}
    </div>
  )
}

/**
 * The guest list on a laptop (ADR-0021): one row per person in a table, with Church and Dinner
 * changed straight from it, and the full guest form for a group in a panel beside the list.
 * `initialOpen` comes from an address like `/wedding/guests/<id>` (R6).
 */
export const WeddingGuestsDesktop = ({
  list,
  initialOpen = null,
}: {
  list: WeddingGuestList
  initialOpen?: string | null
}) => {
  const router = useRouter()
  const {
    data,
    filter,
    answer,
    setAnswer,
    counts,
    peopleOf,
    filterCount,
    event,
    shown,
    pickFilter,
    saveAnswers,
    isSaving,
    shownPerson,
  } = list
  const panel = useWeddingSidePanel({
    initialOpen,
    onClosed: initialOpen ? () => router.replace(BACK) : undefined,
  })

  const openInvite =
    panel.openKey && panel.openKey !== 'new'
      ? (data.invites.find((invite) => invite.id === panel.openKey) ?? null)
      : null
  const openPeople = openInvite ? peopleOf(openInvite) : []
  // The form starts again when its group's saved data changes, unless it holds typing.
  const savedSignature = openInvite ? JSON.stringify(valuesFor(openInvite, openPeople)) : ''
  const liveKey = `${panel.openKey ?? ''}:${savedSignature}`
  const [formKey, setFormKey] = useState(liveKey)
  if (!panel.isDirty && formKey !== liveKey) setFormKey(liveKey)

  const panelTitle = openInvite?.name ?? (panel.openKey === 'new' ? 'Add guest' : 'Guest')

  return (
    <main
      data-desktop
      className="flex flex-1 flex-col gap-4.5 px-8 pt-[calc(2.5rem+var(--theme-pill-room,0px))] pb-8"
    >
      <header className="flex flex-wrap items-center gap-x-7 gap-y-4">
        <h1 className="wedding-display text-[40px] leading-none font-semibold">Guest list</h1>
        <WeddingGuestViews current="/wedding/guests" className="w-96 px-0 pb-0" />
        <WeddingAddButton onClick={() => panel.pick('new')} className="ml-auto">
          + Add guest
        </WeddingAddButton>
      </header>

      <div className="flex items-start gap-6">
        <section aria-label="Guests" className="flex min-w-0 flex-1 flex-col gap-3.5">
          <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2.5">
            <div role="group" aria-label="Show" className="flex flex-wrap gap-1.5">
              {GUEST_FILTERS.map((option) => (
                <button
                  key={option}
                  type="button"
                  aria-pressed={filter === option}
                  onClick={() => pickFilter(option)}
                  className={CHIP}
                >
                  {`${GUEST_FILTER_LABELS[option]} ${filterCount[option]}`}
                </button>
              ))}
            </div>
            <p className="flex flex-col text-[13px] text-muted-foreground">
              {WEDDING_EVENTS.map((each) => (
                <span key={each}>{answersLine(each, counts[each])}</span>
              ))}
            </p>
          </div>
          {event && (
            <div
              role="group"
              aria-label={`${EVENT_LABELS[event]} answers`}
              className="flex flex-wrap gap-1.5"
            >
              {ANSWER_CHIPS.map((option) => (
                <button
                  key={option}
                  type="button"
                  aria-pressed={answer === option}
                  onClick={() => setAnswer(option)}
                  className={CHIP}
                >
                  {`${option === 'all' ? 'All' : RSVP_LABELS[option]} ${option === 'all' ? counts[event].invited : counts[event][option]}`}
                </button>
              ))}
            </div>
          )}

          {data.invites.length === 0 ? (
            <EmptyState
              title="No guests yet"
              message="Add a guest, couple or family to start the list."
            />
          ) : shown.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">No one here yet.</p>
          ) : (
            <div className="overflow-x-auto rounded-[14px] border border-input bg-card">
              <table className="w-full min-w-[40rem] text-left text-sm">
                <thead className="bg-secondary text-xs text-muted-foreground">
                  <tr>
                    <th scope="col" className="w-[29%] px-4 py-2.5 font-semibold">
                      Group
                    </th>
                    <th scope="col" className="w-[21%] px-2 py-2.5 font-semibold">
                      Person
                    </th>
                    <th scope="col" className="w-[17%] px-2 py-2.5 font-semibold">
                      Church
                    </th>
                    <th scope="col" className="w-[17%] px-2 py-2.5 font-semibold">
                      Dinner
                    </th>
                    <th scope="col" className="px-2 py-2.5 pr-4 font-semibold">
                      Dietary needs
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((invite) => {
                    const people = peopleOf(invite)
                    const isOpen = panel.openKey === invite.id
                    // While the group saves, or its form holds typing, its answers wait.
                    const isBusy = isSaving(invite.id) || (isOpen && panel.isDirty)
                    const dietary = people[0] ? dietaryText(people[0]) : null
                    const pick = (index: number, eventPicked: WeddingEvent, choice: Choice) =>
                      void saveAnswers(invite, people, index, changesFor(eventPicked, choice))
                    return (
                      <Fragment key={invite.id}>
                        {people.map((saved, index) => {
                          const guest = shownPerson(saved)
                          return (
                            <tr
                              key={guest.id}
                              className={cn(
                                'border-b last:border-0',
                                index === people.length - 1 && 'border-input',
                                isOpen && 'bg-muted/60',
                              )}
                            >
                              <th scope="row" className="px-4 align-middle font-normal">
                                {index === 0 && (
                                  <button
                                    id={`guest-row-${invite.id}`}
                                    type="button"
                                    aria-expanded={isOpen}
                                    onClick={() => panel.pick(invite.id, `guest-row-${invite.id}`)}
                                    className={cn(
                                      FOCUS,
                                      'wedding-display min-h-9 rounded-md text-left text-[19px] leading-tight font-semibold',
                                      isOpen &&
                                        'text-(--wedding-link) underline underline-offset-4',
                                    )}
                                  >
                                    {invite.name}
                                  </button>
                                )}
                              </th>
                              <td className="px-2 font-medium">{guest.name}</td>
                              {WEDDING_EVENTS.map((each) => (
                                <td key={each} className="px-2 py-1">
                                  <AnswerSelect
                                    guest={guest}
                                    event={each}
                                    disabled={isBusy}
                                    onPick={(choice) => pick(index, each, choice)}
                                  />
                                </td>
                              ))}
                              <td className="px-2 pr-4 text-[13px] font-semibold text-(--wedding-earth)">
                                {index === 0 ? dietary : null}
                              </td>
                            </tr>
                          )
                        })}
                      </Fragment>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {panel.openKey !== null && (
          <WeddingSidePanel
            title={panelTitle}
            focusKey={panel.openKey}
            onClose={panel.close}
            askingAbout={panel.isAsking ? panelTitle : null}
            onKeepEditing={panel.keepEditing}
            onDiscard={() => panel.discard()}
            className="w-[22rem] shrink-0"
          >
            {panel.openKey !== 'new' && !openInvite ? (
              <WeddingMissing
                title="That guest is not on the list"
                backHref={BACK}
                backLabel="Back to the guest list"
              />
            ) : (
              <WeddingGuestForm
                key={formKey}
                invite={openInvite}
                people={openPeople}
                onDone={panel.close}
                onDirtyChange={panel.setIsDirty}
                placement="panel"
              />
            )}
          </WeddingSidePanel>
        )}
      </div>
    </main>
  )
}
