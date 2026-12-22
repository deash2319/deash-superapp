// @vitest-environment node
import { describe, expect, it, vi } from 'vitest'
import type { WeddingOverview } from '../application/wedding-get-overview.use-case'
import { NEW_GUEST_FIELDS, type Guest } from '../domain/wedding-invite.entity'
import { DEFAULT_SETTINGS } from '../domain/wedding-settings.entity'
import { createWeddingMocks } from '../infrastructure/wedding.mocks'
import {
  createWeddingAssistantSource,
  OPEN_TODOS,
  summariseGuests,
  summarisePlan,
  todayIn,
} from './wedding.assistant'

// The reads open the planner as the signed-in person; here it answers with `db.overview`.
const db = vi.hoisted(() => ({ result: null as unknown }))
vi.mock('./wedding.queries', () => ({ openWedding: async () => db.result }))

const guest = (id: string, inviteId: string, name: string, fields: Partial<Guest> = {}): Guest => ({
  id,
  inviteId,
  name,
  position: 0,
  ...NEW_GUEST_FIELDS,
  dietary: [],
  ...fields,
})

const overview: WeddingOverview = {
  settings: {
    ...DEFAULT_SETTINGS,
    weddingDate: '2027-11-27',
    budgetCents: 5_000_000,
    dinnerPaxLimit: 200,
  },
  invites: [
    { id: 'i1', name: 'Tan family', notes: 'private group note' },
    { id: 'i2', name: 'Alex', notes: null },
  ],
  guests: [
    guest('g1', 'i1', 'Mei Tan', {
      churchRsvp: 'yes',
      dinnerRsvp: 'yes',
      tableId: 't1',
      dietary: ['vegetarian'],
      side: 'ash',
      phone: '+6590000000',
      code: 'SECRET1',
    }),
    guest('g2', 'i1', 'Wei Tan', {
      position: 1,
      attendsDinner: false,
      dinnerUndecided: true,
      churchRsvp: 'waiting',
    }),
    guest('g3', 'i2', 'Alex Lim', { churchRsvp: 'yes', dinnerRsvp: 'no', side: 'deon' }),
  ],
  categories: [{ id: 'c1', name: 'SAICO', kind: 'circle', position: 0 }],
  guestCategories: [{ id: 'l1', guestId: 'g3', categoryId: 'c1' }],
  tables: [{ id: 't1', name: '3', seats: 10, position: 0 }],
  vendors: [
    {
      id: 'v1',
      name: 'Shutter Co',
      category: 'photo',
      contactName: 'Sam',
      phone: '+6581111111',
      notes: null,
    },
  ],
  expenses: [
    {
      id: 'x1',
      description: 'Photo deposit',
      category: 'photo',
      amountCents: 50_000,
      dueOn: '2026-12-01',
      paidOn: '2026-11-30',
      vendorId: 'v1',
      remind: true,
    },
    {
      id: 'x2',
      description: 'Photo balance',
      category: 'photo',
      amountCents: 150_000,
      dueOn: '2026-12-25',
      paidOn: null,
      vendorId: 'v1',
      remind: true,
    },
  ],
  todos: [
    { id: 'd1', title: 'Book church', isDone: true, doneAt: new Date('2026-12-01'), position: 0 },
    { id: 'd2', title: 'Pick a florist', isDone: false, doneAt: null, position: 1 },
  ],
}

const TODAY = '2026-12-21'

describe('todayIn', () => {
  it('uses the asker’s day, not the server’s', () => {
    expect(todayIn({ now: new Date('2026-12-20T17:00:00Z'), timeZone: 'Asia/Singapore' })).toBe(
      TODAY,
    )
  })
})

describe('summarisePlan', () => {
  it('gives the date, budget, numbers, to-dos, payments and vendors', () => {
    expect(summarisePlan(overview, TODAY)).toEqual({
      today: TODAY,
      weddingDate: '2027-11-27',
      daysToGo: 341,
      budget: { budget: '$50,000', paid: '$500', stillToPay: '$1,500', left: '$48,000' },
      guests: {
        invited: 3,
        notInviting: 0,
        church: { invited: 3, yes: 2, no: 0, maybe: 0, waiting: 1 },
        dinner: { invited: 2, yes: 1, no: 1, maybe: 0, waiting: 0 },
      },
      dinner: {
        headcount: 1,
        venueLimit: 200,
        waitlist: 1,
        headcountIfWaitlistComes: 2,
        bySide: { deon: 0, ash: 1, both: 0 },
      },
      seating: { seated: 1, toSeat: 0, tables: 1, seats: 10 },
      todos: { open: ['Pick a florist'], openCount: 1, doneCount: 1 },
      paymentsToMake: [
        {
          what: 'Photo balance',
          category: 'Photo',
          amount: '$1,500',
          due: '2026-12-25',
          status: 'Due in 4 days',
        },
      ],
      vendors: [
        {
          name: 'Shutter Co',
          category: 'Photo',
          paid: '$500',
          stillToPay: '$1,500',
          nextDue: '2026-12-25',
        },
      ],
    })
  })

  it('caps the open to-dos it lists but counts them all', () => {
    const many = {
      ...overview,
      todos: Array.from({ length: 40 }, (_, i) => ({
        id: `d${i}`,
        title: `Task ${i}`,
        isDone: false,
        doneAt: null,
        position: i,
      })),
    }
    const plan = summarisePlan(many, TODAY)
    expect(plan.todos.open).toHaveLength(OPEN_TODOS)
    expect(plan.todos.openCount).toBe(40)
  })

  it('works on the sample planner with no date or budget set', () => {
    expect(() => summarisePlan(createWeddingMocks(new Date(2026, 11, 21)), TODAY)).not.toThrow()
    const empty = summarisePlan({ ...overview, settings: DEFAULT_SETTINGS, expenses: [] }, TODAY)
    expect(empty.daysToGo).toBeNull()
    expect(empty.budget).toEqual({ budget: null, paid: '$0', stillToPay: '$0', left: null })
  })
})

describe('summariseGuests', () => {
  it('lists each person on one line with their group, answer, table, needs, side and circles', () => {
    expect(summariseGuests(overview)).toEqual({
      people: 3,
      guests: [
        'Mei Tan: group: Tan family; church yes; dinner yes; invited to church + dinner; dinner plan in; table 3; Vegetarian; side Ash',
        'Wei Tan: group: Tan family; church waiting; dinner not invited; invited to church; dinner plan waitlist; side Both',
        'Alex Lim: group: Alex; church yes; dinner no; invited to church + dinner; dinner plan in; side Deon; circles: SAICO',
      ],
    })
  })

  it('keeps phone numbers, guest-page codes and notes out', () => {
    const text = JSON.stringify([summariseGuests(overview), summarisePlan(overview, TODAY)])
    expect(text).not.toContain('+65')
    expect(text).not.toContain('SECRET1')
    expect(text).not.toContain('private group note')
    expect(text).not.toContain('Sam')
  })
})

describe('wedding assistant source', () => {
  const source = createWeddingAssistantSource({ slug: 'wedding', name: 'Wedding Planner' })
  const context = { now: new Date('2026-12-21T02:00:00Z'), timeZone: 'Asia/Singapore' }

  it('offers the plan and the guest list under its own slug', () => {
    expect(source.reads.map((read) => read.id)).toEqual(['wedding.plan', 'wedding.guests'])
    expect(source.suggestions.length).toBeGreaterThan(0)
  })

  it('reads the shared planner as the signed-in person', async () => {
    db.result = { ok: true, value: { getOverview: async () => overview } }
    expect(await source.reads[0]?.run(context)).toMatchObject({ today: TODAY, daysToGo: 341 })
    expect(await source.reads[1]?.run(context)).toMatchObject({ people: 3 })
  })

  it('throws when nobody is signed in, so Ask reports the read as failed', async () => {
    db.result = { ok: false, error: 'signed-out' }
    await expect(source.reads[0]?.run(context)).rejects.toThrow('signed-out')
  })
})
