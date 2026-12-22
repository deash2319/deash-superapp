'use client'

import Link from 'next/link'
import { useId, useState, type FormEvent } from 'react'
import { Input } from '@/lib/ui/input'
import {
  EVENT_LABELS,
  RSVP_LABELS,
  SIDES,
  SIDE_LABELS,
  WEDDING_EVENTS,
  type Side,
} from '../../domain/wedding.constants'
import { formatLongDate } from '../../domain/wedding-day.entity'
import type { Category } from '../../domain/wedding-category.entity'
import { answerFor, isInvitedTo, type Guest } from '../../domain/wedding-invite.entity'
import { useWeddingStore } from '../hooks/use-wedding-store.hook'
import { WeddingChoice, WeddingChoiceGroup } from './wedding-choice.component'

/** "Ash's list · Church friends, FY", to tell two people of one name apart. */
/**
 * "RSVP: Church Yes · Dinner Maybe · reply by 14 April 2027": both answers, and their own
 * reply-by date when they were invited later (ADR-0020).
 */
export const rsvpLine = (guest: Guest) => {
  const answers = WEDDING_EVENTS.map(
    (event) =>
      `${EVENT_LABELS[event]} ${isInvitedTo(guest, event) ? RSVP_LABELS[answerFor(guest, event).rsvp] : 'not invited'}`,
  )
  const replyBy = guest.replyBy ? [`reply by ${formatLongDate(guest.replyBy)}`] : []
  return `RSVP: ${[...answers, ...replyBy].join(' · ')}`
}

export const describeGuest = (guest: Guest, groupNames: readonly string[]) => {
  const side = guest.side === 'both' ? 'Both lists' : `${SIDE_LABELS[guest.side]}'s list`
  return [side, groupNames.join(', ')].filter(Boolean).join(' · ')
}

type WeddingDinnerPersonProps = {
  guest: Guest
  /** Every group, in order. */
  categories: Category[]
  /** The groups this person is in. */
  categoryIds: string[]
  /** Others with the same name, each with words that tell them apart. */
  duplicates: { guest: Guest; description: string }[]
}

/**
 * Everything about one person that the dinner list can change: their name (to tell two people of
 * one name apart), whose list they're on, their groups, and "same person" for a duplicate.
 * Dietary needs, codes and families stay on the full guest form.
 */
export const WeddingDinnerPerson = ({
  guest,
  categories,
  categoryIds,
  duplicates,
}: WeddingDinnerPersonProps) => {
  const id = useId()
  const { run } = useWeddingStore()
  const [name, setName] = useState(guest.name)
  const [newGroup, setNewGroup] = useState('')
  const [isBusy, setIsBusy] = useState(false)
  const busy = async (work: () => Promise<unknown>) => {
    setIsBusy(true)
    await work()
    setIsBusy(false)
  }

  const rename = (event: FormEvent) => {
    event.preventDefault()
    if (name.trim() === guest.name) return
    void busy(() =>
      run((app) => app.renameGuest({ guestId: guest.id, name }), `Renamed to ${name.trim()}`),
    )
  }
  const setSide = (side: Side) =>
    void busy(() => run((app) => app.setGuestSide({ guestIds: [guest.id], side })))
  const toggle = (categoryId: string, on: boolean) =>
    void busy(() => run((app) => app.tagGuests({ guestIds: [guest.id], categoryId, on })))
  const addGroup = (event: FormEvent) => {
    event.preventDefault()
    if (!newGroup.trim()) return
    void busy(async () => {
      // A name already in use answers that group, so typing an existing one just joins it.
      const created: { id: string | null } = { id: null }
      const saved = await run(async (app) => {
        const result = await app.saveCategory({ id: null, name: newGroup })
        if (result.ok) created.id = result.value.id
        return result
      })
      const added = created.id
      if (saved && added)
        await run((app) => app.tagGuests({ guestIds: [guest.id], categoryId: added, on: true }))
      setNewGroup('')
    })
  }
  const merge = (other: Guest) =>
    void busy(() =>
      run(
        (app) => app.mergeGuests({ keepId: guest.id, removeId: other.id }),
        `Kept one ${guest.name}`,
      ),
    )

  return (
    <div id={`dinner-${guest.id}`} className="flex flex-col pb-3.5">
      {duplicates.length > 0 && (
        <section
          aria-label="Same name"
          className="mt-1 flex flex-col gap-2 rounded-xl bg-(--wedding-due-soft) p-3"
        >
          <p className="text-sm">
            {`Someone else is called ${guest.name}. If it's the same person, keep this one: they take the other's groups and both sides. If not, rename one of them.`}
          </p>
          {duplicates.map(({ guest: other, description }) => (
            <div key={other.id} className="flex items-center justify-between gap-2">
              <p className="min-w-0 text-sm">
                <span className="font-semibold">{other.name}</span>
                <span className="text-muted-foreground">{` · ${description}`}</span>
              </p>
              <button
                type="button"
                disabled={isBusy}
                onClick={() => merge(other)}
                className="h-11 shrink-0 rounded-full border border-(--wedding-due) px-3 text-xs font-semibold text-(--wedding-due)"
              >
                Same person
              </button>
            </div>
          ))}
        </section>
      )}

      <form onSubmit={rename} className="flex flex-col">
        <label
          htmlFor={`${id}-name`}
          className="mt-3 mb-1.5 text-[11px] tracking-[0.12em] text-muted-foreground uppercase"
        >
          Name
        </label>
        <div className="flex gap-2">
          <Input
            id={`${id}-name`}
            value={name}
            autoComplete="off"
            onChange={(event) => setName(event.target.value)}
            className="rounded-xl bg-background"
          />
          <button
            type="submit"
            disabled={isBusy || !name.trim() || name.trim() === guest.name}
            className="h-11 shrink-0 rounded-full border border-primary px-4 text-sm font-semibold text-primary disabled:opacity-50"
          >
            Rename
          </button>
        </div>
      </form>

      <WeddingChoiceGroup label="Whose list">
        {SIDES.map((side) => (
          <WeddingChoice
            key={side}
            pressed={guest.side === side}
            disabled={isBusy}
            onClick={() => guest.side !== side && setSide(side)}
          >
            {SIDE_LABELS[side]}
          </WeddingChoice>
        ))}
      </WeddingChoiceGroup>

      <WeddingChoiceGroup label="Groups">
        {categories.map((category) => {
          const isIn = categoryIds.includes(category.id)
          return (
            <WeddingChoice
              key={category.id}
              size="chip"
              pressed={isIn}
              disabled={isBusy}
              onClick={() => toggle(category.id, !isIn)}
            >
              {category.name}
            </WeddingChoice>
          )
        })}
      </WeddingChoiceGroup>
      <form onSubmit={addGroup} className="mt-2 flex gap-2">
        <label htmlFor={`${id}-group`} className="sr-only">
          New group
        </label>
        <Input
          id={`${id}-group`}
          value={newGroup}
          autoComplete="off"
          placeholder="New group"
          onChange={(event) => setNewGroup(event.target.value)}
          className="rounded-xl bg-background"
        />
        <button
          type="submit"
          disabled={isBusy || !newGroup.trim()}
          className="h-11 shrink-0 rounded-full border border-primary px-4 text-sm font-semibold text-primary disabled:opacity-50"
        >
          Add
        </button>
      </form>

      <p className="mt-3 text-sm text-muted-foreground">{rsvpLine(guest)}</p>
      <Link
        href={`/wedding/guests/${guest.inviteId}`}
        className="inline-flex h-11 items-center text-sm font-semibold text-(--wedding-link) underline underline-offset-4"
      >
        Family, dietary needs and notes
      </Link>
    </div>
  )
}
