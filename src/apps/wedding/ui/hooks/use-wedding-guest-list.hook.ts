'use client'

import { useState } from 'react'
import type { Rsvp } from '../../domain/wedding.constants'
import {
  guestsOf,
  matchesFilter,
  type Guest,
  type GuestFilter,
  type Invite,
  type InviteDraft,
  type PersonDraft,
} from '../../domain/wedding-invite.entity'
import { guestCounts } from '../../domain/wedding-summary.entity'
import { useWeddingStore } from './use-wedding-store.hook'

/** One person's parts and answers, as changed from the list. */
export type PersonChanges = Partial<Omit<PersonDraft, 'name'>>

/**
 * The whole group's draft with one person's change: the quick save sends everyone in the group,
 * built from the data on screen.
 */
export const quickDraft = (
  invite: Invite,
  people: readonly Guest[],
  index: number,
  changes: PersonChanges,
): InviteDraft => ({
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
})

const without = <T>(record: Record<string, T>, key: string) =>
  Object.fromEntries(Object.entries(record).filter(([each]) => each !== key))

/**
 * Everything the guest list shows and does (ADR-0021): the filter and answer, counts, the groups
 * shown, and the quick save of one person's answers. The phone and desktop views only draw it.
 *
 * A group's quick save sends everyone in it from the data on screen, so a second change made
 * while the first is saving could undo it. While a group saves it is marked busy (`isSaving`),
 * the picked answer shows at once (`shownPerson`), and a refused save goes back to the saved one.
 */
export const useWeddingGuestList = () => {
  const { data, run } = useWeddingStore()
  const [filter, setFilter] = useState<GuestFilter>('all')
  const [answer, setAnswer] = useState<Rsvp | 'all'>('all')
  const [openId, setOpenId] = useState<string | null>(null)
  const [saving, setSaving] = useState<Record<string, true>>({})
  const [picked, setPicked] = useState<Record<string, PersonChanges>>({})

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

  const saveAnswers = async (
    invite: Invite,
    people: Guest[],
    index: number,
    changes: PersonChanges,
  ) => {
    const guestId = people[index]?.id
    if (!guestId) return false
    setSaving((before) => ({ ...before, [invite.id]: true }))
    setPicked((before) => ({ ...before, [guestId]: { ...before[guestId], ...changes } }))
    const saved = await run((app) =>
      app.saveInvite({ id: invite.id, draft: quickDraft(invite, people, index, changes) }),
    )
    // Saved: the data now holds it. Refused: the saved answer shows again.
    setPicked((before) => without(before, guestId))
    setSaving((before) => without(before, invite.id))
    return saved
  }

  return {
    data,
    filter,
    answer,
    setAnswer,
    openId,
    setOpenId,
    counts,
    peopleOf,
    filterCount,
    event,
    shown,
    pickFilter,
    saveAnswers,
    isSaving: (inviteId: string) => saving[inviteId] === true,
    /** The person with any answer picked but not saved yet. */
    shownPerson: (guest: Guest): Guest => ({ ...guest, ...picked[guest.id] }),
  }
}

export type WeddingGuestList = ReturnType<typeof useWeddingGuestList>
