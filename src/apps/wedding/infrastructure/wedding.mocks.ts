/**
 * Sample data the app runs on in the browser while the screens are reviewed. Every name is made
 * up; real guests only ever go into Supabase through the app. It stands in for the database, so
 * it lives with the other outside-world code.
 */
import type { DietaryNeed, Rsvp, Side } from '../domain/wedding.constants'
import type { Category, GuestCategory } from '../domain/wedding-category.entity'
import { addDaysToKey, fromDateKey, toDateKey } from '../domain/wedding-day.entity'
import type { Expense } from '../domain/wedding-expense.entity'
import type { GuestPageSeed } from '../application/wedding-guest-page.memory-repository'
import { NEW_GUEST_FIELDS, type Guest, type Invite } from '../domain/wedding-invite.entity'
import {
  TEST_GROUPS,
  TEST_REPLY_BY,
  TEST_STORY,
  TEST_WEDDING_DATE,
  testSections,
} from './wedding-test-guests.mocks'
import type { WeddingSettings } from '../domain/wedding-settings.entity'
import type { Table } from '../domain/wedding-table.entity'
import type { Todo } from '../domain/wedding-todo.entity'
import type { Vendor } from '../domain/wedding-vendor.entity'

/** The design's countdown: the sample wedding is always 142 days away. */
export const MOCK_DAYS_TO_GO = 142

type SampleInvite = [
  name: string,
  people: string[],
  church: boolean,
  dinner: boolean,
  rsvp: Rsvp,
  dietary: DietaryNeed[],
  table: number | null,
]

const INVITES: SampleInvite[] = [
  ['Aunty May & Uncle Leo', ['Aunty May', 'Uncle Leo'], true, true, 'yes', [], 1],
  ['The Rivera family', ['Ana Rivera', 'Ben Rivera', 'Cara Rivera'], true, true, 'yes', [], 1],
  ['Grandma Rose', ['Grandma Rose'], true, true, 'yes', ['no_peanuts'], 1],
  ['Priya & Sam', ['Priya', 'Sam'], true, true, 'yes', ['vegetarian'], 2],
  ['Jun', ['Jun'], false, true, 'yes', ['halal'], 2],
  ['Mei & Tom', ['Mei', 'Tom'], true, true, 'waiting', [], 2],
  ['Office friends', ['Alex', 'Jordan', 'Robin', 'Casey'], false, true, 'yes', [], null],
  ['Kai', ['Kai'], true, true, 'waiting', ['gluten_free'], null],
  ['Pastor Lim', ['Pastor Lim'], true, false, 'yes', [], null],
  ['Church choir', ['Hannah', 'Grace', 'Joel'], true, false, 'waiting', [], null],
  ['Noah', ['Noah'], true, true, 'no', [], null],
  ['Cousin Dev', ['Dev'], false, false, 'waiting', [], null],
]

/** The sample's circles, and each sample group's circle and side, by its place in INVITES. */
const CATEGORY_NAMES = ['Family', 'Church friends', 'Uni', 'Work']
const INVITE_CIRCLES: [circle: number, side: Side][] = [
  [0, 'ash'],
  [0, 'deon'],
  [0, 'ash'],
  [2, 'deon'],
  [2, 'ash'],
  [2, 'both'],
  [3, 'deon'],
  [2, 'ash'],
  [1, 'both'],
  [1, 'ash'],
  [2, 'deon'],
  [0, 'deon'],
]

const TABLES = ['Table 1 · Family', 'Table 2 · Friends', 'Table 3', 'Table 4']

type SampleVendor = [name: string, category: Vendor['category'], contact: string]

const VENDORS: SampleVendor[] = [
  ['Garden Hall', 'venue', 'Ms Tan'],
  ['Petal & Stem', 'flowers', 'Iris'],
  ['Northlight Photo', 'photo', 'Marco'],
  ['Silk Lane Bridal', 'attire', 'Joy'],
  ['Golden Wok Catering', 'food', 'Mr Ong'],
  ['Band & Co', 'rings', 'Lea'],
]

type SampleExpense = [
  description: string,
  category: Vendor['category'],
  dollars: number,
  vendor: number | null,
  dueIn: number | null,
  paidAgo: number | null,
]

/** Paid deposits, a couple due soon (one late), balances later, and a few without a vendor. */
const EXPENSES: SampleExpense[] = [
  ['Venue deposit', 'venue', 1500, 0, null, 60],
  ['Venue balance', 'venue', 2000, 0, 9, null],
  ['Flowers deposit', 'flowers', 300, 1, null, 30],
  ['Flowers balance', 'flowers', 450, 1, 100, null],
  ['Photographer deposit', 'photo', 600, 2, -2, null],
  ['Dress fitting', 'attire', 900, 3, null, 12],
  ['Catering deposit', 'food', 1000, 4, 40, null],
  ['Wedding rings', 'rings', 1200, 5, null, 20],
  ['Church donation', 'church', 200, null, 120, null],
  ['Invitations printing', 'other', 180, null, null, 5],
]

const TODOS: [title: string, doneAgo: number | null][] = [
  ['Book the church', 40],
  ['Choose the photographer', 25],
  ['Send save-the-dates', 10],
  ['Confirm the menu tasting', null],
  ['Order the invitations', null],
  ['Plan the seating', null],
  ['Buy wedding shoes', null],
]

const daysAgo = (now: Date, days: number, hour = 12) => {
  const date = new Date(now)
  date.setDate(date.getDate() - days)
  date.setHours(hour, 0, 0, 0)
  return date
}

/** The sample planner, dated around `now`, with ids that read well in tests. */
export const createWeddingMocks = (now: Date) => {
  const today = toDateKey(now)
  const settings: WeddingSettings = {
    weddingDate: addDaysToKey(today, MOCK_DAYS_TO_GO),
    budgetCents: 800_000,
    defaultTableSeats: 6,
    dinnerPaxLimit: 40,
    replyBy: addDaysToKey(today, 60),
  }
  const tables: Table[] = TABLES.map((name, index) => ({
    id: `table-${index + 1}`,
    name,
    seats: 6,
    position: index,
  }))
  const categories: Category[] = [
    ...CATEGORY_NAMES.map((name, index) => ({
      id: `category-${index + 1}`,
      name,
      kind: 'circle' as const,
      position: index,
    })),
    // A role: what someone is to us rather than where we know them from (ADR-0019).
    { id: 'category-vip', name: 'VIP', kind: 'role', position: CATEGORY_NAMES.length },
  ]
  const guestCategories: GuestCategory[] = []
  const invites: Invite[] = []
  const guests: Guest[] = []
  INVITES.forEach(([name, people, church, dinner, rsvp, dietary, table], index) => {
    const inviteId = `invite-${index + 1}`
    invites.push({ id: inviteId, name, notes: null })
    const [circle, side] = INVITE_CIRCLES[index] ?? [0, 'both']
    people.forEach((person, position) => {
      const id = `guest-${index + 1}-${position + 1}`
      guestCategories.push({ id: `link-${id}`, guestId: id, categoryId: `category-${circle + 1}` })
      guests.push({
        ...NEW_GUEST_FIELDS,
        id,
        side,
        inviteId,
        name: person,
        position,
        tableId: table === null ? null : `table-${table}`,
        seatedAt: table === null ? null : daysAgo(now, 10, index),
        attendsChurch: church,
        attendsDinner: dinner,
        // One sample answer, given to each event they're invited to (ADR-0020).
        churchRsvp: church ? rsvp : 'waiting',
        dinnerRsvp: dinner ? rsvp : 'waiting',
        dietary,
      })
    })
  })
  // Mei answered maybe on the guest page and asked us to check back in three months.
  const mei = guests.find((guest) => guest.name === 'Mei')
  if (mei) {
    const month = fromDateKey(today)
    const checkBackOn = toDateKey(new Date(month.getFullYear(), month.getMonth() + 3, 1))
    Object.assign(mei, {
      churchRsvp: 'maybe',
      churchCheckBackOn: checkBackOn,
      dinnerRsvp: 'maybe',
      dinnerCheckBackOn: checkBackOn,
    })
  }
  // Noah is coming to the church but not the dinner: the answers are given apart.
  const noah = guests.find((guest) => guest.name === 'Noah')
  if (noah) Object.assign(noah, { churchRsvp: 'yes', dinnerRsvp: 'no' })
  // The choir are on the dinner waitlist: invited to the church, not decided for dinner yet
  // (ADR-0019). Two of them have a place in its order; the third has none yet (ADR-0020).
  guests
    .filter((guest) => guest.inviteId === 'invite-10')
    .forEach((guest, index) => {
      guest.dinnerUndecided = true
      guest.waitlistPosition = index < 2 ? index : null
    })
  const vendors: Vendor[] = VENDORS.map(([name, category, contact], index) => ({
    id: `vendor-${index + 1}`,
    name,
    category,
    contactName: contact,
    phone: null,
    notes: null,
  }))
  const expenses: Expense[] = EXPENSES.map(
    ([description, category, dollars, vendor, dueIn, paidAgo], index) => ({
      id: `expense-${index + 1}`,
      description,
      category,
      amountCents: dollars * 100,
      dueOn: dueIn === null ? null : addDaysToKey(today, dueIn),
      paidOn: paidAgo === null ? null : addDaysToKey(today, -paidAgo),
      vendorId: vendor === null ? null : `vendor-${vendor + 1}`,
      remind: true,
    }),
  )
  const todos: Todo[] = TODOS.map(([title, doneAgo], index) => ({
    id: `todo-${index + 1}`,
    title,
    isDone: doneAgo !== null,
    doneAt: doneAgo === null ? null : daysAgo(now, doneAgo),
    position: index,
  }))
  return {
    settings,
    invites,
    guests,
    categories,
    guestCategories,
    tables,
    vendors,
    expenses,
    todos,
  }
}

export type WeddingMocks = ReturnType<typeof createWeddingMocks>

/** The guest page's sample data: the three test groups (TestFamily1, TestClose1, TestFriend1). */
export const createGuestPageMocks = (now: Date): GuestPageSeed => {
  const invites: Invite[] = []
  const guests: Guest[] = []
  const placeholders: GuestPageSeed['placeholders'] = {}
  let number = 0
  TEST_GROUPS.forEach((group) => {
    const inviteId = `test-${group.key}`
    invites.push({ id: inviteId, name: group.name, notes: null })
    group.guests.forEach((person, position) => {
      const id = `test-guest-${++number}`
      guests.push({
        ...NEW_GUEST_FIELDS,
        dietary: [],
        id,
        inviteId,
        name: person.name,
        position,
        attendsChurch: person.church,
        attendsDinner: person.dinner,
        side: person.side,
        code: person.code,
        templateId: `test-template-${person.template}`,
      })
      placeholders[id] = { ...person.placeholders }
    })
  })
  return {
    settings: {
      weddingDate: TEST_WEDDING_DATE,
      budgetCents: null,
      defaultTableSeats: 6,
      dinnerPaxLimit: null,
      replyBy: TEST_REPLY_BY,
    },
    invites,
    guests,
    placeholders,
    sections: testSections(now),
    story: TEST_STORY,
  }
}
