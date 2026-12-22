import {
  categoryIdsOf,
  sortCategories,
  type Category,
  type GuestCategory,
} from './wedding-category.entity'
import type { Guest } from './wedding-invite.entity'
import { MAX_DINNER_PAX, type DinnerPlan, type Side } from './wedding.constants'

type Planned = Pick<Guest, 'attendsDinner' | 'dinnerUndecided'>

/** Where someone stands for dinner (ADR-0019): in, a maybe, or church only. */
export const dinnerPlanOf = (guest: Planned): DinnerPlan => {
  if (guest.attendsDinner) return 'in'
  return guest.dinnerUndecided ? 'maybe' : 'out'
}

/** The two flags that say a plan. */
export const planFields = (plan: DinnerPlan): Planned => ({
  attendsDinner: plan === 'in',
  dinnerUndecided: plan === 'maybe',
})

/** Someone in for dinner is never also a maybe; the database checks this too. */
export const withConsistentPlan = <T extends Planned>(guest: T): T =>
  guest.attendsDinner && guest.dinnerUndecided ? { ...guest, dinnerUndecided: false } : guest

/**
 * The guest moved to a plan. Anyone who isn't in for dinner loses their seat; everyone stays
 * invited to the church (the lists are church guests first). Leaving dinner resets the dinner
 * answer, leaving the waitlist drops their place on it, and joining it clears any personal
 * reply-by date (ADR-0020).
 */
export const withDinnerPlan = (guest: Guest, plan: DinnerPlan): Guest => {
  const from = dinnerPlanOf(guest)
  return {
    ...guest,
    ...planFields(plan),
    attendsChurch: true,
    ...(plan === 'in' ? {} : { tableId: null, seatedAt: null }),
    ...(from === 'in' && plan !== 'in' ? { dinnerRsvp: 'waiting', dinnerCheckBackOn: null } : {}),
    ...(from === 'maybe' && plan !== 'maybe' ? { waitlistPosition: null } : {}),
    ...(plan === 'maybe' ? { replyBy: null } : {}),
  }
}

/** Counts a seat: in for dinner and hasn't said No to dinner. The church answer never counts. */
export const takesDinnerSeat = (guest: Pick<Guest, 'attendsDinner' | 'dinnerRsvp'>) =>
  guest.attendsDinner && guest.dinnerRsvp !== 'no'

export type DinnerCounts = {
  /** People taking a dinner seat: in, and not a No. */
  headcount: number
  in: number
  maybe: number
  out: number
  /** In for dinner but answered No to it, so not counted. */
  saidNo: number
  /** The headcount by whose list they're on. */
  bySide: Record<Side, number>
  /** The headcount if everyone on the waitlist came in. */
  withMaybes: number
}

export const dinnerCounts = (guests: readonly Guest[]): DinnerCounts => {
  const seated = guests.filter(takesDinnerSeat)
  const plans = guests.map(dinnerPlanOf)
  const waitlisted = guests.filter((guest) => dinnerPlanOf(guest) === 'maybe').length
  const side = (which: Side) => seated.filter((guest) => guest.side === which).length
  return {
    headcount: seated.length,
    in: plans.filter((plan) => plan === 'in').length,
    maybe: plans.filter((plan) => plan === 'maybe').length,
    out: plans.filter((plan) => plan === 'out').length,
    saidNo: guests.filter((guest) => guest.attendsDinner && guest.dinnerRsvp === 'no').length,
    bySide: { deon: side('deon'), ash: side('ash'), both: side('both') },
    withMaybes: seated.length + waitlisted,
  }
}

/** How full the dinner is against the limit; `near` from 90%. */
export type PaxTone = 'unset' | 'under' | 'near' | 'full' | 'over'

export type PaxStatus = {
  tone: PaxTone
  /** Seats still free (0 when full or over); null with no limit. */
  left: number | null
  /** People over the limit (0 when within it); null with no limit. */
  over: number | null
  /** 0 to 1 for the bar; 1 when full or over, 0 with no limit. */
  fill: number
}

export const NEAR_LIMIT = 0.9

export const paxStatus = (headcount: number, limit: number | null): PaxStatus => {
  if (limit === null) return { tone: 'unset', left: null, over: null, fill: 0 }
  const tone: PaxTone =
    headcount > limit
      ? 'over'
      : headcount === limit
        ? 'full'
        : headcount >= limit * NEAR_LIMIT
          ? 'near'
          : 'under'
  return {
    tone,
    left: Math.max(limit - headcount, 0),
    over: Math.max(headcount - limit, 0),
    fill: Math.min(headcount / limit, 1),
  }
}

/**
 * The dinner limit as typed: a whole number of people, null when left blank, or `invalid` for
 * anything else ("about 180", "0").
 */
export const parsePaxLimit = (text: string): number | null | 'invalid' => {
  const trimmed = text.replace(/[\s,]/g, '')
  if (trimmed === '') return null
  if (!/^\d+$/.test(trimmed)) return 'invalid'
  const limit = Number(trimmed)
  return limit >= 1 && limit <= MAX_DINNER_PAX ? limit : 'invalid'
}

/** "Jia  Yi." and "jia yi" are the same name: lower case, letters and digits, single spaces. */
export const normalizeName = (name: string) =>
  name
    .toLocaleLowerCase('en')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()

/**
 * People who share a name with someone else on the list, each with the others of that name. Only
 * the whole name counts, so "Nat" and "Nat Koo" are not flagged.
 */
export const findDuplicates = (guests: readonly Guest[]) => {
  const byName = new Map<string, Guest[]>()
  guests.forEach((guest) => {
    const key = normalizeName(guest.name)
    if (!key) return
    byName.set(key, [...(byName.get(key) ?? []), guest])
  })
  const duplicates = new Map<string, Guest[]>()
  byName.forEach((same) => {
    if (same.length < 2) return
    same.forEach((guest) => {
      duplicates.set(
        guest.id,
        same.filter((other) => other.id !== guest.id),
      )
    })
  })
  return duplicates
}

/**
 * Names pasted or typed into Quick add: one per line or split by commas, with list numbers and
 * bullets ("1.", "-", "•") taken off. Blank lines are skipped.
 */
export const parseNames = (text: string) =>
  text
    .split(/[\n,]/)
    .map((line) =>
      line
        .replace(/^\s*(?:\d+[.)]|[-*•])\s*/, '')
        .replace(/\s+/g, ' ')
        .trim(),
    )
    .filter((line) => line.length > 0)

/** What the Dinner plan list is narrowed to. */
export type DinnerFilters = {
  plan: DinnerPlan | 'all'
  side: Side | 'all'
  /** A category's id, `none` for people in no group, or `all`. */
  categoryId: string | 'all' | 'none'
  duplicatesOnly: boolean
  query: string
}

export const NO_DINNER_FILTERS: DinnerFilters = {
  plan: 'all',
  side: 'all',
  categoryId: 'all',
  duplicatesOnly: false,
  query: '',
}

type FilterContext = {
  categoryIds: readonly string[]
  isDuplicate: boolean
}

/** Whether a person shows with these filters; the search matches any part of their name. */
export const matchesDinnerFilters = (
  guest: Guest,
  filters: DinnerFilters,
  { categoryIds, isDuplicate }: FilterContext,
) => {
  if (filters.plan !== 'all' && dinnerPlanOf(guest) !== filters.plan) return false
  if (filters.side !== 'all' && guest.side !== filters.side) return false
  if (filters.categoryId === 'none' && categoryIds.length > 0) return false
  if (
    filters.categoryId !== 'all' &&
    filters.categoryId !== 'none' &&
    !categoryIds.includes(filters.categoryId)
  )
    return false
  if (filters.duplicatesOnly && !isDuplicate) return false
  const query = normalizeName(filters.query)
  return query === '' || normalizeName(guest.name).includes(query)
}

/** A heading on the Dinner plan list and the people under it. */
export type DinnerSection = {
  /** The category's id, or `none`. */
  key: string
  title: string
  guests: Guest[]
}

const byName = (a: Guest, b: Guest) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' })

/** The dinner waitlist in its order: lowest place first, people with none last, then by name. */
export const waitlistOf = (guests: readonly Guest[]) =>
  guests
    .filter((guest) => dinnerPlanOf(guest) === 'maybe')
    .sort(
      (a, b) =>
        (a.waitlistPosition ?? Number.POSITIVE_INFINITY) -
          (b.waitlistPosition ?? Number.POSITIVE_INFINITY) || byName(a, b),
    )

/**
 * People under their first group in the categories' order (so nobody shows twice), each group's
 * people by name, and anyone in no group last under "No group". Empty groups are left out.
 */
export const dinnerSections = (
  guests: readonly Guest[],
  categories: readonly Category[],
  links: readonly GuestCategory[],
): DinnerSection[] => {
  const sorted = sortCategories(categories)
  const sections = new Map<string, Guest[]>()
  guests.forEach((guest) => {
    const key = categoryIdsOf(guest.id, links, sorted)[0] ?? 'none'
    sections.set(key, [...(sections.get(key) ?? []), guest])
  })
  const named = sorted
    .filter((category) => sections.has(category.id))
    .map((category) => ({
      key: category.id,
      title: category.name,
      guests: (sections.get(category.id) ?? []).sort(byName),
    }))
  const none = sections.get('none')
  return none ? [...named, { key: 'none', title: 'No group', guests: none.sort(byName) }] : named
}

/** How a section stands, for its heading: "5 dinner · 2 waitlist · 1 church only". */
export const sectionSummary = (guests: readonly Guest[]) => {
  const counts = dinnerCounts(guests)
  return [
    counts.in > 0 && `${counts.in} dinner`,
    counts.maybe > 0 && `${counts.maybe} waitlist`,
    counts.out > 0 && `${counts.out} church only`,
  ]
    .filter(Boolean)
    .join(' · ')
}
