'use client'

import { SearchIcon, XIcon } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { EmptyState } from '@/lib/ui/states'
import { cn } from '@/lib/utils'
import {
  DINNER_PLANS,
  RSVP_LABELS,
  SIDES,
  SIDE_LABELS,
  type Side,
} from '../../domain/wedding.constants'
import { dinnerPlanOf, sectionSummary } from '../../domain/wedding-dinner.entity'
import type { WeddingDinnerPlan } from '../hooks/use-wedding-dinner-plan.hook'
import { WeddingAddButton } from './wedding-add-button.component'
import { describeGuest, WeddingDinnerPerson } from './wedding-dinner-person.component'
import { WeddingGuestViews } from './wedding-guest-views.component'
import { WeddingOverdueSeats } from './wedding-overdue-seats.component'
import { WeddingPaxMeter } from './wedding-pax-meter.component'
import { PLAN_SHORT_LABELS, WeddingPlanSwitch } from './wedding-plan-switch.component'
import { WeddingQuickAdd } from './wedding-quick-add.component'
import { WeddingWaitlist } from './wedding-waitlist.component'

const FOCUS = 'outline-none focus-visible:ring-3 focus-visible:ring-ring/50'

// A chip in a wrapping row, and a full-width line once the filters have a column (1400 px).
const FILTER = cn(
  FOCUS,
  'h-9 shrink-0 rounded-full border border-input px-3 text-sm font-medium whitespace-nowrap text-muted-foreground aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground',
  'min-[1400px]:w-full min-[1400px]:rounded-[9px] min-[1400px]:border-0 min-[1400px]:px-2.5 min-[1400px]:text-left',
)

const PLAN_TAB = cn(
  FOCUS,
  'h-9 shrink-0 rounded-full border border-input px-3.5 text-sm font-semibold whitespace-nowrap text-muted-foreground aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground',
)

const BAR_BUTTON = cn(
  FOCUS,
  'h-9 rounded-full bg-primary-foreground px-3.5 text-sm font-semibold text-primary',
)

const BAR_SELECT = cn(
  FOCUS,
  'h-9 rounded-full border border-primary-foreground/50 bg-primary px-2 text-sm text-primary-foreground',
)

const BAR_LINK = cn(FOCUS, 'h-9 px-1 text-sm text-primary-foreground underline underline-offset-3')

const SECTION_SELECT = cn(
  FOCUS,
  'h-9 rounded-full border border-input bg-background px-2 text-sm font-semibold text-(--wedding-link)',
)

const sideFilterLabel = (side: 'all' | Side) =>
  side === 'all' ? 'Both lists' : side === 'both' ? 'On both' : `${SIDE_LABELS[side]}'s`

/**
 * The dinner plan on a laptop (ADR-0021), in three columns: the filters, the people as a table per
 * group with a tick box on every row, and a sticky column with the headcount and either the
 * waitlist, the person picked or quick add. Everything comes from `useWeddingDinnerPlan`, so it
 * does what the phone view does.
 */
export const WeddingDinnerDesktop = ({ plan: dinner }: { plan: WeddingDinnerPlan }) => {
  const {
    data,
    filters,
    setFilter,
    people,
    duplicates,
    groupIds,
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
    inviteFromWaitlist,
    closeWaitlist,
    answerDinner,
    saveLimit,
    reorderWaitlist,
  } = dinner

  const openGuest = people.find((guest) => guest.id === openId) ?? null
  const panelHeading = useRef<HTMLHeadingElement>(null)
  const lastRow = useRef<string | null>(null)

  // Opening a person moves focus to their panel; closing it goes back to their row (R9).
  const openKey = openGuest?.id
  useEffect(() => {
    if (openKey) panelHeading.current?.focus()
  }, [openKey])

  const openPerson = (id: string) => {
    lastRow.current = id
    setIsAdding(false)
    setOpenId(openId === id ? null : id)
  }
  const closePanel = () => {
    const back = lastRow.current
    setOpenId(null)
    setIsAdding(false)
    if (back) document.getElementById(`dinner-row-${back}`)?.focus()
  }
  // Ticking also turns on the phone's select mode, so a resize keeps the selection on screen.
  const tick = (id: string) => {
    setIsSelecting(true)
    toggleSelected(id)
  }

  return (
    <main
      data-desktop
      className="flex flex-1 flex-col gap-5 px-8 pt-[calc(2.5rem+var(--theme-pill-room,0px))] pb-8"
    >
      <header className="flex flex-wrap items-center gap-x-7 gap-y-4">
        <h1 className="wedding-display text-[40px] leading-none font-semibold">Dinner plan</h1>
        <WeddingGuestViews current="/wedding/guests/dinner" className="w-96 px-0 pb-0" />
        <WeddingAddButton
          aria-expanded={isAdding}
          onClick={() => {
            setOpenId(null)
            setIsAdding(!isAdding)
          }}
          className="ml-auto"
        >
          {isAdding ? 'Close' : '+ Add people'}
        </WeddingAddButton>
      </header>

      <div className="grid grid-cols-[minmax(0,1fr)_20rem] items-start gap-x-6 gap-y-4 min-[1400px]:grid-cols-[10.25rem_minmax(0,1fr)_20rem]">
        <div
          aria-label="Filters"
          role="group"
          className="col-start-1 row-start-1 flex flex-wrap gap-x-5 gap-y-2.5 min-[1400px]:row-span-2 min-[1400px]:flex-col min-[1400px]:gap-4.5"
        >
          <div className="flex flex-col gap-2">
            <p className="hidden text-[13px] font-semibold min-[1400px]:block">Whose list</p>
            <div
              role="group"
              aria-label="Whose list"
              className="flex flex-wrap gap-1.5 min-[1400px]:flex-col min-[1400px]:gap-0.5"
            >
              {(['all', ...SIDES] as const).map((side) => (
                <button
                  key={side}
                  type="button"
                  aria-pressed={filters.side === side}
                  onClick={() => setFilter({ side })}
                  className={FILTER}
                >
                  {sideFilterLabel(side)}
                </button>
              ))}
              {duplicates.size > 0 && (
                <button
                  type="button"
                  aria-pressed={filters.duplicatesOnly}
                  onClick={() => setFilter({ duplicatesOnly: !filters.duplicatesOnly })}
                  className={cn(FILTER, 'text-(--wedding-due)')}
                >
                  {`Same name ${duplicates.size}`}
                </button>
              )}
            </div>
          </div>
          {data.categories.length > 0 && (
            <div className="flex flex-col gap-2">
              <p className="hidden text-[13px] font-semibold min-[1400px]:block">Group</p>
              <div
                role="group"
                aria-label="Group"
                className="flex flex-wrap gap-1.5 min-[1400px]:flex-col min-[1400px]:gap-0.5"
              >
                <button
                  type="button"
                  aria-pressed={filters.categoryId === 'all'}
                  onClick={() => setFilter({ categoryId: 'all' })}
                  className={FILTER}
                >
                  All groups
                </button>
                {data.categories.map((category) => (
                  <button
                    key={category.id}
                    type="button"
                    aria-pressed={filters.categoryId === category.id}
                    onClick={() => setFilter({ categoryId: category.id })}
                    className={FILTER}
                  >
                    {`${category.name} ${inGroup(category.id)}`}
                  </button>
                ))}
                <button
                  type="button"
                  aria-pressed={filters.categoryId === 'none'}
                  onClick={() => setFilter({ categoryId: 'none' })}
                  className={FILTER}
                >
                  No group
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="col-start-1 row-start-2 flex min-w-0 flex-col gap-4.5 min-[1400px]:col-start-2 min-[1400px]:row-start-1 min-[1400px]:row-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div role="group" aria-label="Show" className="flex flex-wrap gap-1.5">
              {(['all', ...DINNER_PLANS] as const).map((plan) => (
                <button
                  key={plan}
                  type="button"
                  aria-pressed={filters.plan === plan}
                  onClick={() => setFilter({ plan })}
                  className={PLAN_TAB}
                >
                  {plan === 'all'
                    ? `All ${people.length}`
                    : `${PLAN_SHORT_LABELS[plan]} ${counts[plan]}`}
                </button>
              ))}
            </div>
            <label className="flex h-9 w-52 items-center gap-2 rounded-full border border-input bg-card px-3 focus-within:ring-3 focus-within:ring-ring/50">
              <SearchIcon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
              <span className="sr-only">Find someone</span>
              <input
                type="search"
                value={filters.query}
                placeholder="Find someone"
                onChange={(event) => setFilter({ query: event.target.value })}
                className="min-w-0 flex-1 bg-transparent text-sm outline-none"
              />
            </label>
          </div>

          {selected.size > 0 && (
            <section
              aria-label="Change the people selected"
              className="flex flex-wrap items-center gap-2 rounded-[14px] bg-primary px-3.5 py-2.5 text-primary-foreground"
            >
              <span className="mr-1 font-bold">{`${selected.size} selected · Move to`}</span>
              {DINNER_PLANS.map((plan) => (
                <button
                  key={plan}
                  type="button"
                  onClick={() => void moveSelected(plan)}
                  className={BAR_BUTTON}
                >
                  {PLAN_SHORT_LABELS[plan]}
                </button>
              ))}
              <select
                aria-label="Put on a list"
                value=""
                onChange={(event) =>
                  event.target.value && void sideSelected(event.target.value as Side)
                }
                className={BAR_SELECT}
              >
                <option value="">Whose list…</option>
                {SIDES.map((side) => (
                  <option key={side} value={side}>
                    {SIDE_LABELS[side]}
                  </option>
                ))}
              </select>
              {data.categories.length > 0 && (
                <select
                  aria-label="Add to a group"
                  value=""
                  onChange={(event) => event.target.value && void groupSelected(event.target.value)}
                  className={BAR_SELECT}
                >
                  <option value="">Add to group…</option>
                  {data.categories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
                </select>
              )}
              <button
                type="button"
                onClick={() => setSelected(new Set(shown.map((guest) => guest.id)))}
                className={BAR_LINK}
              >
                {`Select all ${shown.length} shown`}
              </button>
              <button type="button" onClick={stopSelecting} className={BAR_LINK}>
                Select none
              </button>
            </section>
          )}

          {people.length === 0 ? (
            <EmptyState
              title="Nobody on the list yet"
              message="Add people with + Add people, then sort them into dinner, the waitlist and church."
            />
          ) : shown.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">Nobody matches.</p>
          ) : (
            sections.map((section) => (
              <section
                key={section.key}
                aria-label={section.title}
                className="flex flex-col gap-1.5"
              >
                <div className="flex items-baseline gap-3">
                  <h2 className="wedding-display text-[23px] leading-tight font-semibold">
                    {section.title}
                  </h2>
                  <p className="flex-1 text-[13px] text-muted-foreground">
                    {sectionSummary(section.guests)}
                  </p>
                  <select
                    aria-label={`Move everyone shown in ${section.title}`}
                    value=""
                    onChange={(event) => {
                      const plan = DINNER_PLANS.find((one) => one === event.target.value)
                      if (plan) void move(section.guests, plan, true)
                    }}
                    className={SECTION_SELECT}
                  >
                    <option value="">
                      {`Move ${section.guests.length === 1 ? '1' : `all ${section.guests.length}`} to…`}
                    </option>
                    {DINNER_PLANS.map((plan) => (
                      <option key={plan} value={plan}>
                        {PLAN_SHORT_LABELS[plan]}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="overflow-x-auto rounded-[14px] border border-input bg-card">
                  <table className="w-full min-w-[34rem] text-left text-sm">
                    <tbody>
                      {section.guests.map((guest) => {
                        const groups = groupsOf(guest)
                        const isOpen = openId === guest.id
                        return (
                          <tr
                            key={guest.id}
                            className="border-b last:border-0 hover:bg-muted/60 has-[button[aria-expanded=true]]:bg-muted"
                          >
                            <td className="w-10 pl-4">
                              <input
                                type="checkbox"
                                checked={selected.has(guest.id)}
                                onChange={() => tick(guest.id)}
                                aria-label={`Select ${guest.name}`}
                                className="block size-4.5 accent-(--primary)"
                              />
                            </td>
                            <th scope="row" className="px-2 py-1.5 font-normal">
                              <button
                                id={`dinner-row-${guest.id}`}
                                type="button"
                                aria-expanded={isOpen}
                                aria-controls={isOpen ? 'dinner-person-panel' : undefined}
                                onClick={() => openPerson(guest.id)}
                                className={cn(
                                  FOCUS,
                                  'min-h-10 rounded-md text-left text-[15px] font-semibold',
                                  dinnerPlanOf(guest) === 'out' && 'text-muted-foreground',
                                  isOpen && 'underline underline-offset-4',
                                )}
                              >
                                {guest.name}
                              </button>
                              {duplicates.has(guest.id) && (
                                <span className="block text-xs font-semibold text-(--wedding-due)">
                                  Same name as someone else
                                </span>
                              )}
                            </th>
                            <td className="px-2 text-muted-foreground">
                              {SIDE_LABELS[guest.side]}
                            </td>
                            <td className="px-2 text-muted-foreground">
                              {groups.length > 1 ? groups.slice(1).join(', ') : null}
                            </td>
                            <td className="px-2 whitespace-nowrap text-muted-foreground">
                              {/* Seats read the dinner answer only (ADR-0020). */}
                              {guest.attendsDinner && guest.dinnerRsvp !== 'waiting'
                                ? `Dinner ${RSVP_LABELS[guest.dinnerRsvp]}`
                                : null}
                            </td>
                            <td className="py-1.5 pr-4 pl-2">
                              <div className="flex justify-end">
                                <WeddingPlanSwitch
                                  label={guest.name}
                                  plan={dinnerPlanOf(guest)}
                                  onChange={(plan) => void move([guest], plan, false)}
                                />
                              </div>
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              </section>
            ))
          )}
        </div>

        <aside
          aria-label="Headcount and details"
          className="sticky top-6 col-start-2 row-span-2 row-start-1 flex max-h-[calc(100dvh-3rem)] flex-col gap-3.5 overflow-y-auto min-[1400px]:col-start-3"
        >
          <WeddingPaxMeter
            key={data.settings.dinnerPaxLimit ?? 'none'}
            counts={counts}
            limit={data.settings.dinnerPaxLimit}
            onSaveLimit={saveLimit}
            className="mx-0"
          />
          {isAdding ? (
            <WeddingQuickAdd
              categories={data.categories}
              onDone={() => setIsAdding(false)}
              className="mx-0"
            />
          ) : openGuest ? (
            <section
              id="dinner-person-panel"
              aria-labelledby="dinner-person-heading"
              className="flex flex-col gap-2 rounded-[18px] border border-input bg-card px-4 pt-3.5"
            >
              <div className="flex items-center justify-between gap-3">
                <h2
                  id="dinner-person-heading"
                  ref={panelHeading}
                  tabIndex={-1}
                  className="wedding-display truncate text-[26px] leading-tight font-semibold outline-none"
                >
                  {openGuest.name}
                </h2>
                <button
                  type="button"
                  aria-label="Close"
                  onClick={closePanel}
                  className={cn(FOCUS, 'grid size-9 shrink-0 place-items-center rounded-[10px]')}
                >
                  <XIcon aria-hidden className="size-4.5" />
                </button>
              </div>
              <WeddingDinnerPerson
                key={openGuest.id}
                guest={openGuest}
                categories={data.categories}
                categoryIds={groupIds.get(openGuest.id) ?? []}
                duplicates={(duplicates.get(openGuest.id) ?? []).map((other) => ({
                  guest: other,
                  description: describeGuest(other, groupsOf(other)),
                }))}
              />
            </section>
          ) : (
            <>
              <WeddingWaitlist
                waitlist={waitlist}
                describe={(guest) => groupsOf(guest)[0] || null}
                seatsFree={seatsFree}
                onInvite={(guest) => void inviteFromWaitlist(guest)}
                onReorder={(ids) => void reorderWaitlist(ids)}
                onClose={() => void closeWaitlist()}
                className="mx-0 mt-0"
              />
              <WeddingOverdueSeats
                overdue={overdue}
                onKeep={(guest) => void answerDinner(guest, 'yes')}
                onRelease={(guest) => void answerDinner(guest, 'no')}
                className="mx-0 mt-0"
              />
            </>
          )}
        </aside>
      </div>
    </main>
  )
}
