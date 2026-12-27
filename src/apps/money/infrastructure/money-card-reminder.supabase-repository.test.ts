import { describe, expect, it } from 'vitest'
import { testCard } from '../application/money-card.fixture'
import { cardCheckRow, cardRow } from './money-card.mappers'
import { createSupabaseCardReminderRepository } from './money-card-reminder.supabase-repository'
import { createFakeSupabase } from './money-supabase.fake'

const HOUSEHOLD = 'h1'
const owner = { householdId: HOUSEHOLD, userId: 'deon' }
const member = (id: string, user_id: string, household_id = HOUSEHOLD) => ({
  id,
  household_id,
  user_id,
  is_deleted: false,
})

const seed = () =>
  createFakeSupabase({
    'money.cards': [
      { ...cardRow(testCard({ id: 'card-1', ownerId: 'deon' }), owner), is_deleted: false },
      // No checks set: nothing to remind anyone about.
      {
        ...cardRow(
          testCard({
            id: 'card-2',
            ownerId: 'ash',
            billCheckDay: null,
            feeCheck: null,
            expiry: null,
          }),
          owner,
        ),
        is_deleted: false,
      },
      {
        ...cardRow(testCard({ id: 'card-3' }), { householdId: 'h2', userId: 'zed' }),
        is_deleted: true,
      },
    ],
    'money.card_checks': [
      {
        ...cardCheckRow(
          {
            id: 'c1',
            cardId: 'card-1',
            kind: 'bill',
            period: '2027-03',
            doneBy: 'ash',
            doneAt: new Date('2027-03-15T02:00:00Z'),
          },
          { householdId: HOUSEHOLD, userId: 'ash' },
        ),
        is_deleted: false,
      },
    ],
    'core.household_members': [
      member('m1', 'deon'),
      member('m2', 'ash'),
      { ...member('m3', 'old'), is_deleted: true },
    ],
    'core.profiles': [
      { id: 'deon', display_name: 'Deon', is_deleted: false },
      { id: 'ash', display_name: 'Ash', is_deleted: false },
    ],
    'core.user_app_prefs': [
      {
        id: 'p1',
        user_id: 'deon',
        app_slug: 'calendar',
        time_zone: 'Europe/London',
        is_deleted: false,
      },
      {
        id: 'p2',
        user_id: 'deon',
        app_slug: 'money',
        time_zone: 'Asia/Singapore',
        is_deleted: false,
      },
      {
        id: 'p3',
        user_id: 'ash',
        app_slug: 'calendar',
        time_zone: 'Asia/Tokyo',
        is_deleted: false,
      },
      { id: 'p4', user_id: 'zed', app_slug: 'money', time_zone: 'Mars/Olympus', is_deleted: false },
      { id: 'p5', user_id: 'kim', app_slug: 'aligner', time_zone: 'Asia/Seoul', is_deleted: false },
      { id: 'p6', user_id: 'lee', app_slug: 'money', time_zone: null, is_deleted: false },
    ],
  })

describe('Supabase card reminders', () => {
  it("reads each person's zone, Money's before Calendar's, leaving out unknown ones", async () => {
    const repository = createSupabaseCardReminderRepository(seed().client)
    expect(await repository.listTimeZones()).toEqual(
      new Map([
        ['deon', 'Asia/Singapore'],
        ['ash', 'Asia/Tokyo'],
      ]),
    )
  })

  it('reads households with a card that has checks, their ticks, members and names', async () => {
    const repository = createSupabaseCardReminderRepository(seed().client)
    const [household, ...others] = await repository.listHouseholds()
    expect(others).toEqual([])
    expect(household?.id).toBe(HOUSEHOLD)
    expect(household?.memberIds).toEqual(['deon', 'ash'])
    expect(household?.names).toEqual(
      new Map([
        ['deon', 'Deon'],
        ['ash', 'Ash'],
      ]),
    )
    expect(household?.cards.map(({ id }) => id)).toEqual(['card-1'])
    expect(household?.checks.map(({ id, doneBy }) => [id, doneBy])).toEqual([['c1', 'ash']])
  })

  it('reads nothing more when no card has checks', async () => {
    const fake = createFakeSupabase()
    expect(await createSupabaseCardReminderRepository(fake.client).listHouseholds()).toEqual([])
  })

  it('records a send once, and takes it back', async () => {
    const fake = createFakeSupabase()
    const repository = createSupabaseCardReminderRepository(fake.client)
    const send = {
      householdId: HOUSEHOLD,
      userId: 'deon',
      cardId: 'card-1',
      kind: 'fee' as const,
      period: '2027',
      round: 0 as const,
      forDate: '2027-03-01',
    }
    expect(await repository.claim(send)).toBe(true)
    expect(fake.rows('money.card_reminder_sends')[0]).toMatchObject({
      user_id: 'deon',
      card_id: 'card-1',
      kind: 'fee',
      period: '2027',
      round: 0,
      for_date: '2027-03-01',
    })
    fake.failNext('insert', 'money.card_reminder_sends', {
      message: 'duplicate key',
      code: '23505',
    })
    expect(await repository.claim(send)).toBe(false)
    await repository.release(send)
    expect(fake.rows('money.card_reminder_sends')[0]).toMatchObject({ is_deleted: true })
    fake.failNext('insert', 'money.card_reminder_sends')
    await expect(repository.claim(send)).rejects.toThrow('record card reminder')
  })
})
