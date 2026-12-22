import { describe, expect, it } from 'vitest'
import { daysBetween, toDateKey } from '../domain/wedding-day.entity'
import { guestCounts, seatingCounts } from '../domain/wedding-summary.entity'
import { createGuestPageMocks, createWeddingMocks, MOCK_DAYS_TO_GO } from './wedding.mocks'

const now = new Date(2030, 0, 10, 9)

it('builds a sample planner dated around today', () => {
  const mocks = createWeddingMocks(now)
  expect(daysBetween(toDateKey(now), mocks.settings.weddingDate ?? '')).toBe(MOCK_DAYS_TO_GO)
  expect(mocks.tables).toHaveLength(4)
  expect(mocks.vendors).toHaveLength(6)
  expect(mocks.todos.filter((todo) => todo.isDone)).toHaveLength(3)
  expect(guestCounts(mocks.invites, mocks.guests)).toMatchObject({ invited: 21, notInviting: 1 })
  expect(seatingCounts(mocks.invites, mocks.guests, mocks.tables)).toMatchObject({
    seated: 11,
    // Kai comes to the church but said no to dinner, so isn't offered a seat.
    toSeat: 4,
  })
})

it('answers church and dinner apart, with an ordered waitlist', () => {
  const { guests } = createWeddingMocks(now)
  expect(guests.find((guest) => guest.name === 'Kai')).toMatchObject({
    churchRsvp: 'yes',
    dinnerRsvp: 'no',
  })
  // Someone at church only has no dinner answer.
  expect(guests.find((guest) => guest.name === 'Pastor Lim')).toMatchObject({
    churchRsvp: 'yes',
    dinnerRsvp: 'waiting',
  })
  const ordered = guests.filter((guest) => guest.waitlistPosition !== null)
  expect(ordered.map((guest) => guest.waitlistPosition)).toEqual([0, 1])
  expect(ordered.every((guest) => guest.dinnerUndecided)).toBe(true)
})

it('ties every guest, payment and seat to a row that exists', () => {
  const mocks = createWeddingMocks(now)
  const ids = (rows: { id: string }[]) => new Set(rows.map((row) => row.id))
  const invites = ids(mocks.invites)
  const tables = ids(mocks.tables)
  const vendors = ids(mocks.vendors)
  expect(mocks.guests.every((guest) => invites.has(guest.inviteId))).toBe(true)
  expect(mocks.guests.every((guest) => guest.tableId === null || tables.has(guest.tableId))).toBe(
    true,
  )
  expect(
    mocks.expenses.every((expense) => expense.vendorId === null || vendors.has(expense.vendorId)),
  ).toBe(true)
})

describe('guest page sample data', () => {
  it('has the three test groups with their codes, parts and placeholders', () => {
    const seed = createGuestPageMocks(new Date(2026, 11, 20))
    expect(seed.invites.map((invite) => invite.name)).toEqual([
      'Test family',
      'Test close friends',
      'Test regular friend',
    ])
    const kit = seed.guests.find((guest) => guest.code === 'TestFriend1')
    expect(kit).toMatchObject({ attendsChurch: true, attendsDinner: false, side: 'ash' })
    expect(seed.placeholders[kit?.id ?? '']?.greeting).toBe('Hi Kit! (test greeting)')
    expect(seed.sections.find((section) => section.key === 'dietary')?.status).toBe('coming_soon')
    expect(seed.settings.replyBy).toBe('2027-03-31')
  })
})
