/** What every wedding use case can answer instead of a value. */
export const WEDDING_ERRORS = [
  'invalid-input',
  'not-found',
  'table-full',
  'not-at-dinner',
  'name-taken',
  'signed-out',
  'no-household',
] as const
export type WeddingError = (typeof WEDDING_ERRORS)[number]

/** Kinds of vendor and payment, in the order the filters show them. */
export const CATEGORIES = [
  'venue',
  'attire',
  'flowers',
  'photo',
  'church',
  'food',
  'rings',
  'other',
] as const
export type Category = (typeof CATEGORIES)[number]

export const CATEGORY_LABELS: Record<Category, string> = {
  venue: 'Venue',
  attire: 'Attire',
  flowers: 'Flowers',
  photo: 'Photo',
  church: 'Church',
  food: 'Food',
  rings: 'Rings',
  other: 'Other',
}

/** A person's answer to one event. */
export const RSVPS = ['waiting', 'yes', 'no', 'maybe'] as const
export type Rsvp = (typeof RSVPS)[number]

export const RSVP_LABELS: Record<Rsvp, string> = {
  waiting: 'Waiting',
  yes: 'Yes',
  no: 'No',
  maybe: 'Maybe',
}

/** Whose guest someone is. Never none. */
export const SIDES = ['deon', 'ash', 'both'] as const
export type Side = (typeof SIDES)[number]

/**
 * Where someone stands for the dinner, which has a pax limit (ADR-0019): in, a maybe we haven't
 * decided on, or church only.
 */
export const DINNER_PLANS = ['in', 'maybe', 'out'] as const
export type DinnerPlan = (typeof DINNER_PLANS)[number]

/** In the planner the dinner maybe is the Waitlist, so it isn't mistaken for a guest's own "Maybe" (ADR-0020). */
export const DINNER_PLAN_LABELS: Record<DinnerPlan, string> = {
  in: 'Dinner',
  maybe: 'Waitlist',
  out: 'Church only',
}

/** The two parts of the day, each answered apart (ADR-0020). */
export const WEDDING_EVENTS = ['church', 'dinner'] as const
export type WeddingEvent = (typeof WEDDING_EVENTS)[number]

export const EVENT_LABELS: Record<WeddingEvent, string> = {
  church: 'Church',
  dinner: 'Dinner',
}

/** Days someone invited from the waitlist, or made church only when it closes, gets to reply. */
export const WAITLIST_REPLY_DAYS = 14

export const SIDE_LABELS: Record<Side, string> = {
  deon: 'Deon',
  ash: 'Ash',
  both: 'Both',
}

/** The most people a dinner limit can be set to; the database checks it too. */
export const MAX_DINNER_PAX = 2000

/** Lengths of a category's name; the database checks it too. */
export const CATEGORY_NAME_MAX_LENGTH = 60

/** A category is a circle (SAICO, uni, family) or a role (best man). */
export const CATEGORY_KINDS = ['circle', 'role'] as const
export type CategoryKind = (typeof CATEGORY_KINDS)[number]

/** The parts of the guest page, each live, coming soon ("check back later") or hidden. */
export const SECTION_KEYS = [
  'greeting',
  'countdown',
  'how_we_know',
  'story',
  'rsvp',
  'songs',
  'dietary',
  'location',
  'wishes',
] as const
export type SectionKey = (typeof SECTION_KEYS)[number]

export const SECTION_STATUSES = ['live', 'coming_soon', 'hidden'] as const
export type SectionStatus = (typeof SECTION_STATUSES)[number]

/** A guest's code: typed by us, 4 to 40 letters, digits or dashes; capitals don't matter. */
export const CODE_PATTERN = /^[A-Za-z0-9-]{4,40}$/

/** The dietary needs offered as chips; anything else is typed into "Other". */
export const DIETARY_NEEDS = ['vegetarian', 'vegan', 'halal', 'no_peanuts', 'gluten_free'] as const
export type DietaryNeed = (typeof DIETARY_NEEDS)[number]

export const DIETARY_LABELS: Record<DietaryNeed, string> = {
  vegetarian: 'Vegetarian',
  vegan: 'Vegan',
  halal: 'Halal',
  no_peanuts: 'No peanuts',
  gluten_free: 'Gluten-free',
}

/** Payments due within this many days show under "due soon". */
export const DUE_SOON_DAYS = 14

/** Seats a new table gets until Settings says otherwise. */
export const DEFAULT_TABLE_SEATS = 6
export const MAX_TABLE_SEATS = 30

/** Lengths the database also checks. */
export const NAME_MAX_LENGTH = 120
export const TABLE_NAME_MAX_LENGTH = 60
export const TODO_MAX_LENGTH = 200
export const NOTES_MAX_LENGTH = 500
export const PHONE_MAX_LENGTH = 40

/**
 * The six main screens, in the order of the bottom bar. The bar and the desktop sidebar both read
 * this list (ADR-0021); the bar adds its icons by `href`. Settings sits behind Home's gear on
 * phones, so only the manifest's list adds it.
 */
export const WEDDING_TABS = [
  { href: '/wedding', label: 'Home' },
  { href: '/wedding/guests', label: 'Guests' },
  { href: '/wedding/seating', label: 'Seating' },
  { href: '/wedding/expenses', label: 'Expenses' },
  { href: '/wedding/vendors', label: 'Vendors' },
  { href: '/wedding/todo', label: 'To-do' },
] as const
export type WeddingTabHref = (typeof WEDDING_TABS)[number]['href']
