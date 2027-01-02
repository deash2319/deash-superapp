/**
 * Sample data Money runs on in the browser while the screens are reviewed. It stands in for the
 * database, so it lives with the other outside-world code. Dates move with today, so the
 * month on screen always has data.
 */
import type { MoneyPeople, ReceiptDraft, ReceiptReader } from '../application/money.ports'
import type { MoneyCategory } from '../domain/money-category.entity'
import type { Friend, FriendBill, FriendShare, FriendsInput } from '../domain/money-friend.entity'
import type { MerchantRule } from '../domain/money-merchant-rule.entity'
import { monthOf, shiftMonth } from '../domain/money-month.entity'
import type { Pot, PotContribution } from '../domain/money-pot.entity'
import type { Settlement, SharedExpense } from '../domain/money-shared-expense.entity'
import { startingPresets, type SplitPreset } from '../domain/money-split-preset.entity'
import type { MoneyTransaction } from '../domain/money-transaction.entity'
import {
  DEFAULT_MINE_CATEGORIES,
  DEFAULT_US_CATEGORIES,
  type TransactionKind,
} from '../domain/money.constants'

/** The two of you in the sample, until sign-in gives the real household. */
export const MOCK_PEOPLE: MoneyPeople = {
  me: { id: 'mock-me', name: 'Deon' },
  partner: { id: 'mock-partner', name: 'Ash' },
}

export type MoneySeed = {
  people: MoneyPeople
  categories: MoneyCategory[]
  transactions: MoneyTransaction[]
  rules: MerchantRule[]
  expenses: SharedExpense[]
  settlements: Settlement[]
  pots: Pot[]
  contributions: PotContribution[]
  friends: FriendsInput
  splitPresets: SplitPreset[]
}

const ME = MOCK_PEOPLE.me.id
const PARTNER = 'mock-partner'

const slug = (name: string) => name.toLowerCase().replace(/[^a-z]+/g, '-')

const defaultCategories = (): MoneyCategory[] => [
  ...DEFAULT_MINE_CATEGORIES.map((name, position) => ({
    id: `mock-mine-${slug(name)}`,
    ownerId: ME,
    name,
    monthlyBudgetCents: null,
    position,
    split: null,
  })),
  ...DEFAULT_US_CATEGORIES.map((name, position) => ({
    id: `mock-us-${slug(name)}`,
    ownerId: null,
    name,
    monthlyBudgetCents: null,
    position,
    split: null,
  })),
]

const defaultPresets = () => {
  let next = 0
  return startingPresets(ME, () => `mock-split-${next++}`)
}

/** Nothing spent yet: the categories a new household starts with. */
export const createEmptyMoneySeed = (): MoneySeed => ({
  people: MOCK_PEOPLE,
  categories: defaultCategories(),
  transactions: [],
  rules: [],
  expenses: [],
  settlements: [],
  pots: [],
  contributions: [],
  friends: { friends: [], groups: [], bills: [], payments: [] },
  splitPresets: defaultPresets(),
})

const mine = (name: string) => `mock-mine-${slug(name)}`
const us = (name: string) => `mock-us-${slug(name)}`

/** A day in `month`, never later than today, so the sample has nothing in the future. */
const dayIn = (month: string, day: number, today: Date) => {
  const isThisMonth = month === monthOf(today)
  const capped = isThisMonth ? Math.min(day, today.getDate()) : day
  return `${month}-${String(capped).padStart(2, '0')}`
}

type ChargeRow = [day: number, description: string, dollars: number, category: string | null]

/**
 * This month adds up to the design's figures: $2,318 with your share of Us, Food $40 over its
 * $400 budget, Shopping $140 up on last month, one FairPrice charge to sort, and two that repeat.
 */
const THIS_MONTH: ChargeRow[] = [
  [1, 'Ya Kun Kaya Toast', 6.8, 'Food'],
  [2, 'GRAB *TRIP', 18.5, 'Transport'],
  [3, 'Spotify', 11.98, 'Subscriptions'],
  [3, 'Netflix', 19.98, 'Subscriptions'],
  [4, 'Uniqlo Orchard', 89.9, 'Shopping'],
  [5, 'GrabFood McDonalds', 28.7, 'Food'],
  [6, 'Din Tai Fung', 96, 'Food'],
  [7, 'Shopee', 122.1, 'Shopping'],
  [7, 'Golden Village', 32.99, 'Fun'],
  [8, 'EZ-Link top up', 50, 'Transport'],
  [8, 'FairPrice Xtra', 38.55, null],
  [9, 'Tim Ho Wan', 54, 'Food'],
  [9, 'Climb Central', 100, 'Fun'],
  [10, 'Lazada', 300, 'Shopping'],
  [11, 'Cold Storage', 72, 'Food'],
  [11, 'GRAB *TRIP', 24, 'Transport'],
  [12, 'Paradise Dynasty', 182.5, 'Food'],
]

const LAST_MONTH: ChargeRow[] = [
  [3, 'Spotify', 11.98, 'Subscriptions'],
  [3, 'Netflix', 19.98, 'Subscriptions'],
  [6, 'Zalora', 372, 'Shopping'],
  [9, 'Hawker dinners', 380, 'Food'],
  [14, 'GRAB *TRIP', 120, 'Transport'],
]

const toCents = (dollars: number) => Math.round(dollars * 100)

/** Made-up friends: two owe you, you owe one, one is settled, and one owes only the other of you. */
const sampleFriends = (now: Date): FriendsInput => {
  const month = monthOf(now)
  const createdAt = new Date(now.getFullYear(), now.getMonth(), 1)
  const friend = (name: string, colour: number): Friend => ({
    id: `mock-friend-${slug(name)}`,
    name,
    colour,
    paynowName: null,
    isRemoved: false,
    createdAt,
  })
  const [robin, sam, kit, alex] = ['Robin', 'Sam', 'Kit', 'Alex'].map(friend) as [
    Friend,
    Friend,
    Friend,
    Friend,
  ]
  const share = (
    id: string,
    { id: friendId }: Friend,
    owesCents: number,
    extra: Partial<FriendShare> = {},
  ): FriendShare => ({
    id: `mock-share-${id}`,
    friendId,
    memberId: ME,
    direction: 'to-member',
    owesCents,
    settledBy: null,
    position: 0,
    ...extra,
  })
  const bill = (
    id: string,
    day: number,
    description: string,
    rest: Pick<FriendBill, 'amountCents' | 'present' | 'shares'> & Partial<FriendBill>,
  ): FriendBill => ({
    id: `mock-friends-${id}`,
    payer: { kind: 'member', id: ME },
    spentOn: dayIn(month, day, now),
    description,
    note: null,
    scanId: null,
    createdBy: ME,
    createdAt,
    ...rest,
  })
  return {
    friends: [robin, sam, kit, alex],
    groups: [
      {
        id: 'mock-group-dance',
        name: 'Dance crew',
        icon: '💃',
        friendIds: [robin.id, sam.id, kit.id],
        createdAt,
      },
    ],
    bills: [
      bill('tickets', 3, 'Concert tickets', {
        amountCents: 12_000,
        present: [ME, robin.id],
        shares: [share('tickets', robin, 6000)],
      }),
      bill('brunch', 5, 'Brunch', {
        payer: { kind: 'friend', id: robin.id },
        amountCents: 6000,
        present: [ME, robin.id, sam.id],
        shares: [share('brunch', robin, 2000, { direction: 'to-friend' })],
      }),
      bill('hotpot', 8, 'Hotpot dinner', {
        amountCents: 9000,
        present: [ME, robin.id, sam.id],
        shares: [
          share('hotpot-robin', robin, 3000),
          share('hotpot-sam', sam, 3000, { position: 1 }),
        ],
      }),
      bill('drinks', 9, 'Drinks', {
        payer: { kind: 'friend', id: kit.id },
        amountCents: 3000,
        present: [ME, kit.id],
        shares: [share('drinks', kit, 1500, { direction: 'to-friend' })],
      }),
      bill('gift', 1, 'Birthday present', {
        amountCents: 5000,
        present: [ME, robin.id],
        shares: [share('gift', robin, 2500, { settledBy: 'mock-payment-robin' })],
      }),
      bill('taxi', 4, 'Taxi', {
        payer: { kind: 'member', id: PARTNER },
        amountCents: 2800,
        present: [PARTNER, alex.id],
        shares: [share('taxi', alex, 1400, { memberId: PARTNER })],
        createdBy: PARTNER,
      }),
    ],
    payments: [
      {
        id: 'mock-payment-robin',
        friendId: robin.id,
        memberId: ME,
        direction: 'to-member',
        amountCents: 2500,
        paidOn: dayIn(month, 2, now),
        createdAt,
      },
      {
        id: 'mock-payment-sam',
        friendId: sam.id,
        memberId: ME,
        direction: 'to-member',
        amountCents: 1000,
        paidOn: dayIn(month, 10, now),
        createdAt,
      },
    ],
  }
}

/** What Ash paid back last month. */
const LAST_PAYMENT = 'mock-settlement-last-month'

/** The sample month: Mine, Us, a pot and the two of you, as in the design. */
export const createMoneyMocks = (now: Date): MoneySeed => {
  const month = monthOf(now)
  const lastMonth = shiftMonth(month, -1)
  const created = new Date(now)

  const charge = (
    [day, description, dollars, category]: ChargeRow,
    inMonth: string,
    index: number,
    kind: TransactionKind = 'spend',
  ): MoneyTransaction => ({
    id: `mock-charge-${inMonth}-${index}`,
    ownerId: ME,
    spentOn: dayIn(inMonth, day, now),
    description,
    amountCents: toCents(dollars),
    kind,
    categoryId: category === null ? null : mine(category),
    note: null,
    source: 'app',
    sourceRef: null,
    createdAt: created,
  })

  const bill = (
    day: number,
    inMonth: string,
    description: string,
    dollars: number,
    category: string,
    paidBy: string,
  ): SharedExpense => ({
    id: `mock-bill-${inMonth}-${slug(description)}`,
    spentOn: dayIn(inMonth, day, now),
    description,
    amountCents: toCents(dollars),
    categoryId: us(category),
    paidBy,
    otherOwesCents: Math.floor(toCents(dollars) / 2),
    otherOwesPercent: null,
    servicePercent: null,
    gstPercent: null,
    items: [],
    settledBy: null,
    scanId: null,
    note: null,
    createdBy: paidBy,
    createdAt: created,
  })

  const seed = createEmptyMoneySeed()
  const categories = seed.categories.map((category) => {
    if (category.id === mine('Food')) return { ...category, monthlyBudgetCents: 40_000 }
    if (category.id === mine('Transport')) return { ...category, monthlyBudgetCents: 15_000 }
    if (category.id === us('Home and mortgage')) {
      return { ...category, split: { personId: ME, percent: 65 } }
    }
    return category
  })

  return {
    people: MOCK_PEOPLE,
    categories: [
      ...categories,
      // Ash's own category: hidden from you, as the database hides it.
      {
        id: 'mock-partner-gifts',
        ownerId: PARTNER,
        name: 'Gifts',
        monthlyBudgetCents: null,
        position: 0,
        split: null,
      },
    ],
    transactions: [
      ...THIS_MONTH.map((row, index) => charge(row, month, index)),
      charge([1, 'Salary', 5200, null], month, 99, 'income'),
      ...LAST_MONTH.map((row, index) => charge(row, lastMonth, index)),
      {
        ...charge([5, 'Sephora', 210, null], month, 0),
        id: 'mock-partner-charge',
        ownerId: PARTNER,
        categoryId: 'mock-partner-gifts',
      },
    ],
    rules: [
      { id: 'mock-rule-grab', ownerId: ME, match: 'grab trip', categoryId: mine('Transport') },
      { id: 'mock-rule-spotify', ownerId: ME, match: 'spotify', categoryId: mine('Subscriptions') },
    ],
    expenses: [
      bill(1, month, 'Mortgage', 1200, 'Home and mortgage', ME),
      bill(4, month, 'NTUC FairPrice', 280, 'Groceries', ME),
      bill(6, month, 'Sheng Siong', 140, 'Groceries', PARTNER),
      bill(9, month, 'Burnt Ends', 310, 'Dining', PARTNER),
      bill(10, month, 'Florist deposit', 210, 'Wedding', PARTNER),
      {
        ...bill(20, lastMonth, 'SP utilities', 600, 'Home and mortgage', ME),
        settledBy: LAST_PAYMENT,
      },
    ],
    settlements: [
      {
        id: LAST_PAYMENT,
        fromId: PARTNER,
        toId: ME,
        amountCents: 30_000,
        settledOn: dayIn(lastMonth, 28, now),
        note: 'PayNow',
        createdAt: created,
      },
    ],
    pots: [
      {
        id: 'mock-pot-wedding',
        name: 'Wedding',
        targetCents: 2_000_000,
        targetOn: `${shiftMonth(month, 11)}-27`,
        createdAt: created,
      },
    ],
    contributions: [
      {
        id: 'mock-pot-me',
        potId: 'mock-pot-wedding',
        memberId: ME,
        amountCents: 370_000,
        addedOn: dayIn(lastMonth, 1, now),
        note: null,
        createdAt: created,
      },
      {
        id: 'mock-pot-partner',
        potId: 'mock-pot-wedding',
        memberId: PARTNER,
        amountCents: 250_000,
        addedOn: dayIn(lastMonth, 1, now),
        note: null,
        createdAt: created,
      },
    ],
    splitPresets: defaultPresets(),
    friends: sampleFriends(now),
  }
}

/** The receipt in the design, as the photo reader would return it. */
export const MOCK_RECEIPT: ReceiptDraft = {
  description: 'Jumbo Seafood',
  servicePercent: 10,
  gstPercent: 9,
  lines: [
    { name: 'Chilli crab', amountCents: 6800 },
    { name: 'Salted egg squid', amountCents: 1800 },
    { name: 'Teh peng x2', amountCents: 560 },
    { name: 'Durian dessert', amountCents: 900 },
    { name: 'Beer', amountCents: 1400 },
  ],
}

/**
 * Stands in for the Gemini receipt reader until the shared AI helper is on main: whatever the
 * photo, it reads the design's receipt.
 */
export const mockReceiptReader: ReceiptReader = async () => ({ ok: true, value: MOCK_RECEIPT })
