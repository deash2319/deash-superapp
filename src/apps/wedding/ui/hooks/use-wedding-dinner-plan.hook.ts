'use client'

import { useMemo, useState } from 'react'
import { SIDE_LABELS, type DinnerPlan, type Side } from '../../domain/wedding.constants'
import { categoryIdsOf } from '../../domain/wedding-category.entity'
import {
  dinnerCounts,
  dinnerSections,
  findDuplicates,
  matchesDinnerFilters,
  NO_DINNER_FILTERS,
  planFields,
  paxStatus,
  waitlistOf,
  type DinnerFilters,
} from '../../domain/wedding-dinner.entity'
import { overdueForDinner, waitlistReplyBy } from '../../domain/wedding-rsvp.entity'
import type { Guest } from '../../domain/wedding-invite.entity'
import { DINNER_PLAN_LABELS } from '../../domain/wedding.constants'
import { useWeddingStore } from './use-wedding-store.hook'

/** "Moved 5 to Waitlist", "Moved Ana to Dinner". */
export const movedText = (names: readonly string[], plan: DinnerPlan) =>
  `Moved ${names.length === 1 ? names[0] : `${names.length} people`} to ${DINNER_PLAN_LABELS[plan]}`

/**
 * Everything the dinner plan shows and does (ADR-0019, ADR-0021): filters, moves shown before the
 * database answers, the person open, the selection, counts, and every action. The phone and
 * desktop views only draw it, so resizing the window keeps filters and selections.
 */
export const useWeddingDinnerPlan = () => {
  const { data, today, run } = useWeddingStore()
  const [filters, setFilters] = useState<DinnerFilters>(NO_DINNER_FILTERS)
  // Moves shown straight away, before the database answers.
  const [pending, setPending] = useState<Record<string, DinnerPlan>>({})
  const [openId, setOpenId] = useState<string | null>(null)
  const [isSelecting, setIsSelecting] = useState(false)
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set())
  const [isAdding, setIsAdding] = useState(false)
  const [sectionMenu, setSectionMenu] = useState<string | null>(null)

  const people = useMemo(() => {
    const listed = new Set(data.invites.map((invite) => invite.id))
    return data.guests
      .filter((guest) => listed.has(guest.inviteId))
      .map((guest) => {
        const plan = pending[guest.id]
        return plan ? { ...guest, ...planFields(plan) } : guest
      })
  }, [data.guests, data.invites, pending])
  const duplicates = useMemo(() => findDuplicates(people), [people])
  const groupIds = useMemo(
    () =>
      new Map(
        people.map((guest) => [
          guest.id,
          categoryIdsOf(guest.id, data.guestCategories, data.categories),
        ]),
      ),
    [people, data.guestCategories, data.categories],
  )
  const groupName = new Map(data.categories.map((category) => [category.id, category.name]))
  const groupsOf = (guest: Guest) =>
    (groupIds.get(guest.id) ?? []).map((id) => groupName.get(id) ?? '')

  const counts = dinnerCounts(people)
  const waitlist = waitlistOf(people)
  const overdue = overdueForDinner(people, today, data.settings.replyBy)
  const seatsFree = paxStatus(counts.headcount, data.settings.dinnerPaxLimit).left

  const inviteFromWaitlist = (guest: Guest) =>
    run(
      (app) =>
        app.setDinnerPlan({
          guestIds: [guest.id],
          plan: 'in',
          replyBy: waitlistReplyBy('in', today, data.settings.replyBy),
        }),
      `Invited ${guest.name} to dinner`,
    )
  const closeWaitlist = () =>
    run(
      (app) =>
        app.setDinnerPlan({
          guestIds: waitlist.map((guest) => guest.id),
          plan: 'out',
          replyBy: waitlistReplyBy('out', today, data.settings.replyBy),
        }),
      'Waitlist closed',
    )
  const answerDinner = (guest: Guest, rsvp: 'yes' | 'no') =>
    run(
      (app) => app.setGuestAnswer({ guestIds: [guest.id], event: 'dinner', rsvp }),
      rsvp === 'yes' ? `Kept ${guest.name}'s seat` : `Released ${guest.name}'s seat`,
    )
  const shown = people.filter((guest) =>
    matchesDinnerFilters(guest, filters, {
      categoryIds: groupIds.get(guest.id) ?? [],
      isDuplicate: duplicates.has(guest.id),
    }),
  )
  const sections = dinnerSections(shown, data.categories, data.guestCategories)
  const inGroup = (categoryId: string) =>
    people.filter((guest) => (groupIds.get(guest.id) ?? []).includes(categoryId)).length
  const setFilter = (changes: Partial<DinnerFilters>) => setFilters({ ...filters, ...changes })

  const move = async (guests: readonly Guest[], plan: DinnerPlan, announce: boolean) => {
    const ids = guests.map((guest) => guest.id)
    setPending((before) => ({ ...before, ...Object.fromEntries(ids.map((id) => [id, plan])) }))
    await run(
      (app) => app.setDinnerPlan({ guestIds: ids, plan }),
      announce
        ? movedText(
            guests.map((guest) => guest.name),
            plan,
          )
        : undefined,
    )
    setPending((before) =>
      Object.fromEntries(Object.entries(before).filter(([id]) => !ids.includes(id))),
    )
  }

  const selectedGuests = people.filter((guest) => selected.has(guest.id))
  const toggleSelected = (id: string) => {
    const next = new Set(selected)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    setSelected(next)
  }
  const stopSelecting = () => {
    setIsSelecting(false)
    setSelected(new Set())
  }
  const moveSelected = async (plan: DinnerPlan) => {
    await move(selectedGuests, plan, true)
    stopSelecting()
  }
  const sideSelected = async (side: Side) => {
    const ids = selectedGuests.map((guest) => guest.id)
    await run(
      (app) => app.setGuestSide({ guestIds: ids, side }),
      `${ids.length} on ${SIDE_LABELS[side]}'s list`,
    )
    stopSelecting()
  }
  const groupSelected = async (categoryId: string) => {
    const ids = selectedGuests.map((guest) => guest.id)
    await run(
      (app) => app.tagGuests({ guestIds: ids, categoryId, on: true }),
      `Added ${ids.length} to ${groupName.get(categoryId) ?? 'the group'}`,
    )
    stopSelecting()
  }

  const saveLimit = (dinnerPaxLimit: number | null) =>
    run((app) => app.saveSettings({ ...data.settings, dinnerPaxLimit }), 'Dinner limit saved')
  const reorderWaitlist = (ids: string[]) => run((app) => app.setWaitlistOrder({ guestIds: ids }))

  return {
    data,
    run,
    filters,
    setFilter,
    people,
    duplicates,
    groupIds,
    groupName,
    groupsOf,
    counts,
    waitlist,
    overdue,
    seatsFree,
    shown,
    sections,
    inGroup,
    move,
    openId,
    setOpenId,
    isSelecting,
    setIsSelecting,
    selected,
    setSelected,
    toggleSelected,
    stopSelecting,
    moveSelected,
    sideSelected,
    groupSelected,
    isAdding,
    setIsAdding,
    sectionMenu,
    setSectionMenu,
    inviteFromWaitlist,
    closeWaitlist,
    answerDinner,
    saveLimit,
    reorderWaitlist,
  }
}

export type WeddingDinnerPlan = ReturnType<typeof useWeddingDinnerPlan>
