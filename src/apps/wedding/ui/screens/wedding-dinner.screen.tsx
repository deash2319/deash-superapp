'use client'

import { SearchIcon } from 'lucide-react'
import { useMemo, useState } from 'react'
import { EmptyState } from '@/lib/ui/states'
import { cn } from '@/lib/utils'
import {
  DINNER_PLANS,
  DINNER_PLAN_LABELS,
  RSVP_LABELS,
  SIDES,
  SIDE_LABELS,
  type DinnerPlan,
  type Side,
} from '../../domain/wedding.constants'
import { categoryIdsOf } from '../../domain/wedding-category.entity'
import {
  dinnerCounts,
  dinnerPlanOf,
  dinnerSections,
  findDuplicates,
  matchesDinnerFilters,
  NO_DINNER_FILTERS,
  planFields,
  paxStatus,
  sectionSummary,
  waitlistOf,
  type DinnerFilters,
} from '../../domain/wedding-dinner.entity'
import { overdueForDinner, waitlistReplyBy } from '../../domain/wedding-rsvp.entity'
import type { Guest } from '../../domain/wedding-invite.entity'
import { WeddingAddButton } from '../components/wedding-add-button.component'
import { describeGuest, WeddingDinnerPerson } from '../components/wedding-dinner-person.component'
import { WeddingGuestViews } from '../components/wedding-guest-views.component'
import { WeddingPageHeader } from '../components/wedding-page-header.component'
import { WeddingOverdueSeats } from '../components/wedding-overdue-seats.component'
import { WeddingPaxMeter } from '../components/wedding-pax-meter.component'
import { PLAN_SHORT_LABELS, WeddingPlanSwitch } from '../components/wedding-plan-switch.component'
import { WeddingQuickAdd } from '../components/wedding-quick-add.component'
import { WeddingWaitlist } from '../components/wedding-waitlist.component'
import { useWeddingStore } from '../hooks/use-wedding-store.hook'

const CHIP =
  'h-9 shrink-0 rounded-full border border-input px-3 text-sm font-medium whitespace-nowrap text-muted-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50 aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground'

const SELECT =
  'h-11 min-w-0 flex-1 rounded-full border border-input bg-background px-3 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50'

/** "Moved 5 to Waitlist", "Moved Ana to Dinner". */
export const movedText = (names: readonly string[], plan: DinnerPlan) =>
  `Moved ${names.length === 1 ? names[0] : `${names.length} people`} to ${DINNER_PLAN_LABELS[plan]}`

const SIDE_DOT: Record<Side, string> = {
  deon: 'bg-primary',
  ash: 'bg-(--wedding-earth)',
  both: 'bg-gradient-to-r from-primary to-(--wedding-earth)',
}

type RowProps = {
  guest: Guest
  groups: string[]
  isDuplicate: boolean
  isOpen: boolean
  isSelecting: boolean
  isSelected: boolean
  onToggleOpen: () => void
  onToggleSelected: () => void
  onMove: (plan: DinnerPlan) => void
}

const DinnerRow = ({
  guest,
  groups,
  isDuplicate,
  isOpen,
  isSelecting,
  isSelected,
  onToggleOpen,
  onToggleSelected,
  onMove,
}: RowProps) => {
  const plan = dinnerPlanOf(guest)
  return (
    <div className="flex min-h-16 items-center gap-2 py-1.5">
      {isSelecting && (
        <input
          type="checkbox"
          checked={isSelected}
          onChange={onToggleSelected}
          aria-label={`Select ${guest.name}`}
          className="size-5 shrink-0 accent-(--primary)"
        />
      )}
      <button
        type="button"
        aria-expanded={isOpen}
        aria-controls={isOpen ? `dinner-${guest.id}` : undefined}
        onClick={isSelecting ? onToggleSelected : onToggleOpen}
        className="flex min-w-0 flex-1 flex-col py-1 text-left"
      >
        <span className="flex items-center gap-1.5">
          <span aria-hidden className={cn('size-2 shrink-0 rounded-full', SIDE_DOT[guest.side])} />
          <span
            className={cn(
              'truncate text-base font-semibold',
              plan === 'out' && 'text-muted-foreground',
            )}
          >
            {guest.name}
          </span>
        </span>
        <span className="truncate text-xs text-muted-foreground">
          {[
            SIDE_LABELS[guest.side],
            groups.length > 1 ? groups.slice(1).join(', ') : null,
            // Seats read the dinner answer only (ADR-0020).
            guest.attendsDinner && guest.dinnerRsvp !== 'waiting'
              ? `Dinner ${RSVP_LABELS[guest.dinnerRsvp]}`
              : null,
          ]
            .filter(Boolean)
            .join(' · ')}
        </span>
        {isDuplicate && (
          <span className="text-xs font-semibold text-(--wedding-due)">
            Same name as someone else
          </span>
        )}
      </button>
      {!isSelecting && <WeddingPlanSwitch label={guest.name} plan={plan} onChange={onMove} />}
    </div>
  )
}

/**
 * Sorting everyone invited to the church down to a dinner list that fits the venue (ADR-0019):
 * the headcount against the limit at the top, one tap per person to move them between Dinner,
 * the Waitlist and Church, filters by side and group, whole groups or a selection moved at once,
 * people who share a name flagged, and quick add for pasted lists.
 */
export const WeddingDinnerScreen = () => {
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

  return (
    <main className="flex flex-1 flex-col">
      <WeddingPageHeader
        kicker="Guests"
        title="Dinner plan"
        action={
          <WeddingAddButton aria-expanded={isAdding} onClick={() => setIsAdding(!isAdding)}>
            {isAdding ? 'Close' : '+ Add people'}
          </WeddingAddButton>
        }
      />
      <WeddingGuestViews current="/wedding/guests/dinner" />

      {isAdding && (
        <div className="pb-3">
          <WeddingQuickAdd categories={data.categories} onDone={() => setIsAdding(false)} />
        </div>
      )}

      <WeddingPaxMeter
        key={data.settings.dinnerPaxLimit ?? 'none'}
        counts={counts}
        limit={data.settings.dinnerPaxLimit}
        onSaveLimit={(dinnerPaxLimit) =>
          run((app) => app.saveSettings({ ...data.settings, dinnerPaxLimit }), 'Dinner limit saved')
        }
      />

      <WeddingWaitlist
        waitlist={waitlist}
        describe={(guest) => groupsOf(guest)[0] || null}
        seatsFree={seatsFree}
        onInvite={(guest) => void inviteFromWaitlist(guest)}
        onReorder={(ids) => void run((app) => app.setWaitlistOrder({ guestIds: ids }))}
        onClose={() => void closeWaitlist()}
      />
      <WeddingOverdueSeats
        overdue={overdue}
        onKeep={(guest) => void answerDinner(guest, 'yes')}
        onRelease={(guest) => void answerDinner(guest, 'no')}
      />

      <div
        role="group"
        aria-label="Show"
        className="flex gap-3.5 overflow-x-auto border-b px-6 pt-2"
      >
        {(['all', ...DINNER_PLANS] as const).map((plan) => (
          <button
            key={plan}
            type="button"
            aria-pressed={filters.plan === plan}
            onClick={() => setFilter({ plan })}
            className="min-h-11 border-b-2 border-transparent py-3 text-sm font-medium whitespace-nowrap text-muted-foreground aria-pressed:border-primary aria-pressed:text-foreground"
          >
            {plan === 'all' ? `All ${people.length}` : `${PLAN_SHORT_LABELS[plan]} ${counts[plan]}`}
          </button>
        ))}
      </div>

      <div className="flex flex-col gap-2 px-6 pt-3">
        <div className="flex gap-2">
          <label className="flex h-11 min-w-0 flex-1 items-center gap-2 rounded-full border border-input bg-card px-3">
            <SearchIcon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
            <span className="sr-only">Find someone</span>
            <input
              type="search"
              value={filters.query}
              placeholder="Find someone"
              onChange={(event) => setFilter({ query: event.target.value })}
              className="min-w-0 flex-1 bg-transparent text-base outline-none"
            />
          </label>
          <button
            type="button"
            aria-pressed={isSelecting}
            onClick={() => (isSelecting ? stopSelecting() : setIsSelecting(true))}
            className="h-11 shrink-0 rounded-full border border-primary px-4 text-sm font-semibold text-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground"
          >
            {isSelecting ? 'Done' : 'Select'}
          </button>
        </div>
        <div role="group" aria-label="Whose list" className="flex gap-1.5 overflow-x-auto pb-0.5">
          {(['all', ...SIDES] as const).map((side) => (
            <button
              key={side}
              type="button"
              aria-pressed={filters.side === side}
              onClick={() => setFilter({ side })}
              className={CHIP}
            >
              {side === 'all'
                ? 'Both lists'
                : side === 'both'
                  ? 'On both'
                  : `${SIDE_LABELS[side]}'s`}
            </button>
          ))}
          {duplicates.size > 0 && (
            <button
              type="button"
              aria-pressed={filters.duplicatesOnly}
              onClick={() => setFilter({ duplicatesOnly: !filters.duplicatesOnly })}
              className={cn(CHIP, 'border-(--wedding-due) text-(--wedding-due)')}
            >
              {`Same name ${duplicates.size}`}
            </button>
          )}
        </div>
        {data.categories.length > 0 && (
          <div role="group" aria-label="Group" className="flex gap-1.5 overflow-x-auto pb-0.5">
            <button
              type="button"
              aria-pressed={filters.categoryId === 'all'}
              onClick={() => setFilter({ categoryId: 'all' })}
              className={CHIP}
            >
              All groups
            </button>
            {data.categories.map((category) => (
              <button
                key={category.id}
                type="button"
                aria-pressed={filters.categoryId === category.id}
                onClick={() => setFilter({ categoryId: category.id })}
                className={CHIP}
              >
                {`${category.name} ${inGroup(category.id)}`}
              </button>
            ))}
            <button
              type="button"
              aria-pressed={filters.categoryId === 'none'}
              onClick={() => setFilter({ categoryId: 'none' })}
              className={CHIP}
            >
              No group
            </button>
          </div>
        )}
        {isSelecting && (
          <div className="flex items-center justify-between text-sm">
            <span>{`${selected.size} selected`}</span>
            <button
              type="button"
              onClick={() =>
                setSelected(
                  selected.size === shown.length
                    ? new Set()
                    : new Set(shown.map((guest) => guest.id)),
                )
              }
              className="h-11 font-semibold text-(--wedding-link) underline underline-offset-4"
            >
              {selected.size === shown.length && shown.length > 0
                ? 'Select none'
                : `Select all ${shown.length} shown`}
            </button>
          </div>
        )}
      </div>

      <div className="flex flex-col px-6 pb-4">
        {people.length === 0 ? (
          <EmptyState
            title="Nobody on the list yet"
            message="Add people with + Add people, then sort them into dinner, the waitlist and church."
          />
        ) : shown.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">Nobody matches.</p>
        ) : (
          sections.map((section) => (
            <section key={section.key} aria-label={section.title} className="pt-4">
              <div className="flex items-center justify-between gap-2 border-b pb-1.5">
                <div className="min-w-0">
                  <h2 className="wedding-display truncate text-[22px] leading-tight font-semibold">
                    {section.title}
                  </h2>
                  <p className="text-xs text-muted-foreground">{sectionSummary(section.guests)}</p>
                </div>
                {!isSelecting && (
                  <button
                    type="button"
                    aria-expanded={sectionMenu === section.key}
                    onClick={() => setSectionMenu(sectionMenu === section.key ? null : section.key)}
                    className="h-11 shrink-0 text-sm font-semibold text-(--wedding-link)"
                  >
                    {`Move ${section.guests.length === 1 ? '1' : `all ${section.guests.length}`}`}
                  </button>
                )}
              </div>
              {sectionMenu === section.key && (
                <div
                  role="group"
                  aria-label={`Move everyone shown in ${section.title}`}
                  className="flex gap-2 py-2"
                >
                  {DINNER_PLANS.map((plan) => (
                    <button
                      key={plan}
                      type="button"
                      onClick={() => {
                        setSectionMenu(null)
                        void move(section.guests, plan, true)
                      }}
                      className="h-11 flex-1 rounded-full border border-primary text-sm font-semibold text-primary"
                    >
                      {PLAN_SHORT_LABELS[plan]}
                    </button>
                  ))}
                </div>
              )}
              <ul className="flex flex-col">
                {section.guests.map((guest) => {
                  const isOpen = openId === guest.id
                  const groups = groupsOf(guest)
                  return (
                    <li
                      key={guest.id}
                      className={cn(
                        'border-b',
                        isOpen && 'my-2 rounded-[18px] border border-input bg-card px-3.5',
                      )}
                    >
                      <DinnerRow
                        guest={guest}
                        groups={groups}
                        isDuplicate={duplicates.has(guest.id)}
                        isOpen={isOpen}
                        isSelecting={isSelecting}
                        isSelected={selected.has(guest.id)}
                        onToggleOpen={() => setOpenId(isOpen ? null : guest.id)}
                        onToggleSelected={() => toggleSelected(guest.id)}
                        onMove={(plan) => void move([guest], plan, false)}
                      />
                      {isOpen && !isSelecting && (
                        <WeddingDinnerPerson
                          guest={guest}
                          categories={data.categories}
                          categoryIds={groupIds.get(guest.id) ?? []}
                          duplicates={(duplicates.get(guest.id) ?? []).map((other) => ({
                            guest: other,
                            description: describeGuest(other, groupsOf(other)),
                          }))}
                        />
                      )}
                    </li>
                  )
                })}
              </ul>
            </section>
          ))
        )}
      </div>

      {isSelecting && selected.size > 0 && (
        <section
          aria-label="Change the people selected"
          className="sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] mt-auto flex flex-col gap-2 border-t bg-card px-6 pt-3 pb-3"
        >
          <p className="text-sm font-semibold">{`Move ${selected.size} to`}</p>
          <div className="flex gap-2">
            {DINNER_PLANS.map((plan) => (
              <button
                key={plan}
                type="button"
                onClick={() => void moveSelected(plan)}
                className="h-11 flex-1 rounded-full bg-primary text-sm font-semibold text-primary-foreground"
              >
                {PLAN_SHORT_LABELS[plan]}
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            <label className="sr-only" htmlFor="dinner-bulk-side">
              Put on a list
            </label>
            <select
              id="dinner-bulk-side"
              value=""
              onChange={(event) =>
                event.target.value && void sideSelected(event.target.value as Side)
              }
              className={SELECT}
            >
              <option value="">Whose list…</option>
              {SIDES.map((side) => (
                <option key={side} value={side}>
                  {SIDE_LABELS[side]}
                </option>
              ))}
            </select>
            {data.categories.length > 0 && (
              <>
                <label className="sr-only" htmlFor="dinner-bulk-group">
                  Add to a group
                </label>
                <select
                  id="dinner-bulk-group"
                  value=""
                  onChange={(event) => event.target.value && void groupSelected(event.target.value)}
                  className={SELECT}
                >
                  <option value="">Add to group…</option>
                  {data.categories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
                </select>
              </>
            )}
          </div>
        </section>
      )}
    </main>
  )
}
