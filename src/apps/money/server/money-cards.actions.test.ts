import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getViewer } from '@/lib/auth/viewer'
import { testDraft } from '../application/money-card.fixture'
import { createFakeSupabase } from '../infrastructure/money-supabase.fake'
import {
  addMccRulesAction,
  deleteCardAction,
  deleteMccRuleAction,
  getCardsAction,
  saveCardAction,
  saveMoneyAccentsAction,
  saveMoneyTimeZoneAction,
  sendTestCardReminderAction,
  tickCardCheckAction,
  untickCardCheckAction,
} from './money-cards.actions'

vi.mock('@/lib/auth/viewer', () => ({ getViewer: vi.fn() }))
const sendMoneyTestReminder = vi.hoisted(() => vi.fn(async () => true))
vi.mock('./money-card-reminders', () => ({ sendMoneyTestReminder }))

const signIn = (client: object | null) => {
  if (!client) {
    vi.mocked(getViewer).mockResolvedValue({ ok: false, error: 'signed-out' })
    return
  }
  vi.mocked(getViewer).mockResolvedValue({
    ok: true,
    value: { client, userId: 'user-1', householdId: 'household-1' },
  } as never)
}

beforeEach(() => vi.clearAllMocks())

describe('Cards server actions', () => {
  it('save, read, tick and untick as the person signed in', async () => {
    const fake = createFakeSupabase()
    signIn(fake.client)
    const saved = await saveCardAction(testDraft())
    expect(saved.ok).toBe(true)
    const cardId = saved.ok ? saved.value.id : ''
    expect(fake.rows('money.cards')[0]).toMatchObject({
      owner_id: 'user-1',
      household_id: 'household-1',
    })

    expect(
      await addMccRulesAction({
        cardId,
        list: 'earns',
        ranges: [{ from: 5812, to: 5812 }],
        note: null,
      }),
    ).toEqual({ ok: true, value: 1 })
    const ticked = await tickCardCheckAction({ cardId, kind: 'bill', period: '2027-03' })
    expect(ticked.ok).toBe(true)

    const read = await getCardsAction()
    expect(read.cards).toHaveLength(1)
    expect(read.rules).toHaveLength(1)
    expect(read.checks).toHaveLength(1)

    const ruleId = read.rules[0]?.id ?? ''
    expect(await deleteMccRuleAction(ruleId)).toEqual({ ok: true, value: null })
    expect(await untickCardCheckAction(ticked.ok ? ticked.value.id : '')).toEqual({
      ok: true,
      value: null,
    })
    expect(await deleteCardAction(cardId)).toEqual({ ok: true, value: null })
    expect((await getCardsAction()).cards).toEqual([])
  })

  it('refuses input of the wrong shape before reaching the database', async () => {
    signIn(createFakeSupabase().client)
    expect(await saveCardAction({ ...testDraft(), rewardType: 'gold' } as never)).toEqual({
      ok: false,
      error: 'invalid-input',
    })
    expect(
      await tickCardCheckAction({ cardId: 'card-1', kind: 'bill', period: '2027-03-01' }),
    ).toEqual({
      ok: false,
      error: 'invalid-input',
    })
    expect(
      await addMccRulesAction({
        cardId: 'card-1',
        list: 'earns',
        ranges: [{ from: 1.5, to: 2 }],
        note: null,
      }),
    ).toEqual({ ok: false, error: 'invalid-input' })
    expect(await deleteCardAction('')).toEqual({ ok: false, error: 'invalid-input' })
    expect(getViewer).not.toHaveBeenCalled()
  })

  it('asks to sign in again when nobody is signed in', async () => {
    signIn(null)
    expect(await saveCardAction(testDraft())).toEqual({ ok: false, error: 'signed-out' })
    await expect(getCardsAction()).rejects.toThrow('sign in again')
  })
})

describe('Money time zone and test reminder actions', () => {
  it('saves a real time zone on the Money row of the person signed in', async () => {
    const fake = createFakeSupabase()
    signIn(fake.client)
    expect(await saveMoneyTimeZoneAction('Asia/Singapore')).toEqual({ ok: true, value: null })
    expect(fake.rows('core.user_app_prefs')).toEqual([
      expect.objectContaining({ app_slug: 'money', time_zone: 'Asia/Singapore' }),
    ])
  })

  it('refuses a zone that is not one, and asks to sign in when nobody is', async () => {
    signIn(createFakeSupabase().client)
    expect(await saveMoneyTimeZoneAction('Mars/Olympus')).toEqual({
      ok: false,
      error: 'invalid-input',
    })
    signIn(null)
    expect(await saveMoneyTimeZoneAction('Asia/Singapore')).toEqual({
      ok: false,
      error: 'signed-out',
    })
  })

  it('saves your own colours, and nothing that is not one', async () => {
    const fake = createFakeSupabase()
    signIn(fake.client)
    expect(await saveMoneyAccentsAction({ record: 'rust' })).toEqual({
      ok: true,
      value: { record: 'rust' },
    })
    expect(fake.rows('core.user_app_prefs')).toEqual([
      expect.objectContaining({ app_slug: 'money', accents: { record: 'rust' } }),
    ])
    const invalid = { ok: false, error: 'invalid-input' }
    expect(await saveMoneyAccentsAction({ record: 'pink' } as never)).toEqual(invalid)
    expect(await saveMoneyAccentsAction({ hall: 'rust' } as never)).toEqual(invalid)
    signIn(null)
    expect(await saveMoneyAccentsAction({})).toEqual({ ok: false, error: 'signed-out' })
  })

  it('sends a test reminder', async () => {
    expect(await sendTestCardReminderAction()).toBe(true)
    expect(sendMoneyTestReminder).toHaveBeenCalled()
  })
})
