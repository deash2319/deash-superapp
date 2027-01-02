/** Everything is stored in cents; the app is for one Singapore household. */
export const CURRENCY = 'SGD' as const

/** What a bill can be paid in, with the decimals the currency itself has. */
export const CURRENCIES = {
  SGD: { symbol: 'S$', decimals: 2 },
  JPY: { symbol: '¥', decimals: 0 },
  MYR: { symbol: 'RM', decimals: 2 },
  USD: { symbol: 'US$', decimals: 2 },
  EUR: { symbol: '€', decimals: 2 },
  GBP: { symbol: '£', decimals: 2 },
  KRW: { symbol: '₩', decimals: 0 },
  THB: { symbol: '฿', decimals: 2 },
  TWD: { symbol: 'NT$', decimals: 2 },
  HKD: { symbol: 'HK$', decimals: 2 },
  AUD: { symbol: 'A$', decimals: 2 },
  IDR: { symbol: 'Rp', decimals: 2 },
  CNY: { symbol: '¥', decimals: 2 },
  VND: { symbol: '₫', decimals: 0 },
} as const

/** A spend counts toward the month; a refund or income counts back. */
export const TRANSACTION_KINDS = ['spend', 'refund', 'income'] as const

/** Who an item on a receipt is for: both of you, only the one who paid, or only the other. */
export const SPLIT_FOR = ['both', 'payer', 'other'] as const

/** How a shared expense is split when there is no itemised receipt. */
export const SPLIT_MODES = ['percent', 'half', 'all-theirs', 'all-mine', 'custom'] as const

/** Where the split slider stops to begin with, as what one person covers; Settings changes them. */
export const DEFAULT_SPLIT_PERCENTS = [0, 35, 50, 65, 100] as const
/** With fewer there is nothing to slide to; with more the labels no longer fit on a phone. */
export const MIN_SPLIT_PRESETS = 2
export const MAX_SPLIT_PRESETS = 7

/** Sent in place of a split mode to edit an itemised bill and leave its items as they are. */
export const KEEP_ITEMS = 'items'

/** Singapore restaurant defaults; both can be changed per bill. GST is charged on top of service. */
export const RECEIPT_DEFAULTS = { servicePercent: 10, gstPercent: 9 } as const

/** Categories a new person starts with in Mine; they can rename, add and remove them. */
export const DEFAULT_MINE_CATEGORIES = [
  'Food',
  'Shopping',
  'Transport',
  'Subscriptions',
  'Bills',
  'Health',
  'Fun',
  'Other',
] as const

/**
 * Categories the two of you start with in Us: big ones, each with the small ones in it. The
 * migration that added the second level holds the same list for a household from before.
 */
export const DEFAULT_US_CATEGORIES = [
  {
    name: 'Home and mortgage',
    icon: '🏡',
    small: [
      ['Mortgage', '🏦'],
      ['Utilities', '💡'],
      ['Repairs', '🔧'],
    ],
  },
  { name: 'Groceries', icon: '🧺', small: [['Supermarket', '🛒']] },
  {
    name: 'Food',
    icon: '🍴',
    small: [
      ['Ramen', '🍜'],
      ['Bubble tea', '🧋'],
      ['Cafe', '☕'],
      ['Restaurant', '🍽️'],
      ['Hawker and takeaway', '🍱'],
    ],
  },
  {
    name: 'Transport',
    icon: '🚗',
    small: [
      ['Taxi and Grab', '🚕'],
      ['Train and bus', '🚇'],
      ['Car and charging', '⚡'],
    ],
  },
  {
    name: 'Shopping',
    icon: '🛍️',
    small: [
      ['Online', '📦'],
      ['Clothes', '👕'],
      ['Household', '🏠'],
    ],
  },
  {
    name: 'Entertainment',
    icon: '🎉',
    small: [
      ['Movies', '🎬'],
      ['Couple activities', '💑'],
      ['Shows and events', '🎤'],
    ],
  },
  { name: 'Wedding', icon: '💍', small: [] },
  {
    name: 'Travel',
    icon: '🧳',
    small: [
      ['Flights', '✈️'],
      ['Stays', '🏨'],
      ['Attractions', '🎟️'],
    ],
  },
  { name: 'Other', icon: '🗂️', small: [] },
] as const satisfies readonly {
  name: string
  icon: string
  small: readonly (readonly [name: string, icon: string])[]
}[]

/** What a bill of Us with no category is called, wherever it shows. */
export const UNSORTED_NAME = 'Needs sorting'

/** How often sorting a bill by itself is tried; the database counts, and stops there too. */
export const MAX_SORT_TRIES = 3

/** Shown in Mine as its own bar: your share of what you both spent in Us. */
export const US_SHARE_LABEL = 'Your share of Us'

export const MAX_DESCRIPTION_LENGTH = 200
export const MAX_NAME_LENGTH = 40
export const MAX_ITEM_NAME_LENGTH = 80
export const MAX_PAYNOW_NAME_LENGTH = 100
export const NOTE_MAX_LENGTH = 200
export const MAX_PERCENT = 30
/** How many versions of an unsent bill a phone keeps: its first and the latest ones. */
export const MAX_BILL_VERSIONS = 20
/** How many payments between the two of you show in Record, each with the bills it settled. */
export const MAX_PAID_BACK = 12
/** More lines than any receipt has; it only stops a runaway request. */
export const MAX_SCAN_ITEMS = 200
/** Far more friends than one bill ever has; it only stops a runaway request. */
export const MAX_FRIENDS_ON_BILL = 50

/** A category is called out in "Worth a look" when it rose this much on last month. */
export const INSIGHT_RISE_CENTS = 5_000
/** A charge with the same merchant and amount in this many months in a row reads as a subscription. */
export const REPEAT_CHARGE_MONTHS = 2
/** At most this many tips show at once, most useful first. */
export const MAX_INSIGHTS = 3

/** Expected failures a use case returns instead of throwing; the screens turn them into words. */
export const MONEY_ERRORS = [
  'not-found',
  'invalid-input',
  'not-yours',
  'empty-statement',
  'unreadable-statement',
  'nothing-to-settle',
  'unreadable-receipt',
  'name-taken',
  /** A big category cannot go while it has small ones in it. */
  'has-small-categories',
  /** Someone else changed it since this screen read it; the newest is shown instead. */
  'changed-meanwhile',
  'ai-unavailable',
  'ai-busy',
  'signed-out',
  /** The database could not be reached or refused the change; nothing was saved. */
  'save-failed',
] as const

export type MoneyError = (typeof MONEY_ERRORS)[number]
export type TransactionKind = (typeof TRANSACTION_KINDS)[number]
export type SplitFor = (typeof SPLIT_FOR)[number]
export type SplitMode = (typeof SPLIT_MODES)[number]
