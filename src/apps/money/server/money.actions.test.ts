import { beforeEach, describe, expect, it, vi } from 'vitest'
import { generateObject } from '@/integrations/ai/ai'
import { getViewer } from '@/lib/auth/viewer'
import { getHubContext } from '@/lib/hub-context/hub-context.queries'
import { createFakeSupabase } from '../infrastructure/money-supabase.fake'
import { withFriendBillFunction } from '../infrastructure/money-test-rows.fixture'
import type { FriendBill } from '../domain/money-friend.entity'
import {
  addStarterCategoriesAction,
  deleteTransactionAction,
  getMoneyOverviewAction,
  deleteFriendBillAction,
  deleteFriendGroupAction,
  readReceiptAction,
  recordFriendPaymentAction,
  deleteSplitPresetAction,
  saveFriendAction,
  saveFriendBillAction,
  saveFriendGroupAction,
  setFriendRemovedAction,
  undoFriendPaymentAction,
  saveSplitPresetAction,
  saveCategoryAction,
  saveSharedExpenseAction,
  saveTransactionAction,
} from './money.actions'

vi.mock('@/integrations/ai/ai', () => ({ generateObject: vi.fn() }))
vi.mock('@/lib/auth/viewer', () => ({ getViewer: vi.fn() }))
vi.mock('@/lib/hub-context/hub-context.queries', () => ({ getHubContext: vi.fn() }))

const HOUSEHOLD = 'household-1'
const ME = 'user-1'

/** Signs someone in, or nobody with `null`; the viewer and hub are the shell's (ADR-0015). */
const signIn = (claims: { sub: string } | null, client: object = {}) => {
  if (!claims) {
    vi.mocked(getViewer).mockResolvedValue({ ok: false, error: 'signed-out' })
    vi.mocked(getHubContext).mockResolvedValue(null)
    return
  }
  vi.mocked(getViewer).mockResolvedValue({
    ok: true,
    value: { client, userId: claims.sub, householdId: HOUSEHOLD },
  } as never)
  vi.mocked(getHubContext).mockResolvedValue({
    userId: claims.sub,
    householdId: HOUSEHOLD,
    members: [{ id: claims.sub, name: 'Deon', colour: null, isYou: true }],
    themes: {},
    accents: {},
  })
}

const AI_ANSWER = {
  isReceipt: true,
  place: '  Jumbo Seafood  ',
  items: [
    { name: 'Chilli crab', price: 88.004 },
    { name: ' ', price: 4 },
    { name: 'Tiger beer x2', price: 28 },
    { name: 'Member discount', price: -10.5 },
    { name: 'Rounding', price: 0 },
  ],
  hasService: true,
  servicePercent: 10,
  hasGst: true,
  gstPercent: 9,
}

const photo = { mimeType: 'image/jpeg' as const, base64: 'abcd' }

const answer = (value: object) =>
  vi.mocked(generateObject).mockResolvedValue({ ok: true, value } as never)

beforeEach(() => {
  vi.clearAllMocks()
  vi.spyOn(console, 'error').mockImplementation(() => {})
  signIn({ sub: 'user-1' })
})

describe('readReceiptAction', () => {
  it('asks Gemini on the server and turns its answer into items in cents', async () => {
    answer(AI_ANSWER)
    expect(await readReceiptAction(photo)).toEqual({
      ok: true,
      value: {
        description: 'Jumbo Seafood',
        lines: [
          { name: 'Chilli crab', amountCents: 8800 },
          { name: 'Tiger beer x2', amountCents: 2800 },
          { name: 'Member discount', amountCents: -1050 },
        ],
        servicePercent: 10,
        gstPercent: 9,
      },
    })
    const request = vi.mocked(generateObject).mock.calls[0]?.[0]
    expect(request?.task).toBe('money-receipt')
    expect(request?.messages).toEqual([
      { role: 'user', text: 'Read the items on this receipt.', images: [photo] },
    ])
  })

  it('sets service and GST to 0 when the receipt adds neither, and no place when none is printed', async () => {
    answer({ ...AI_ANSWER, place: ' ', hasService: false, hasGst: false })
    const result = await readReceiptAction(photo)
    expect(result.ok && result.value.description).toBeNull()
    expect(result.ok && result.value.servicePercent).toBe(0)
    expect(result.ok && result.value.gstPercent).toBe(0)
  })

  it('says when the photo is not a receipt', async () => {
    answer({ ...AI_ANSWER, isReceipt: false, items: [] })
    expect(await readReceiptAction(photo)).toEqual({ ok: false, error: 'unreadable' })
  })

  it.each([
    ['not-configured', 'ai-unavailable'],
    ['rate-limited', 'ai-busy'],
    ['blocked', 'unreadable'],
    ['invalid-output', 'unreadable'],
    ['failed', 'unreadable'],
  ] as const)('turns the helper error %s into %s', async (kind, error) => {
    vi.mocked(generateObject).mockResolvedValue({ ok: false, error: { kind } } as never)
    expect(await readReceiptAction(photo)).toEqual({ ok: false, error })
  })

  it('only reads for someone signed in', async () => {
    signIn(null)
    expect(await readReceiptAction(photo)).toEqual({ ok: false, error: 'signed-out' })
    vi.mocked(getViewer).mockResolvedValue({ ok: false, error: 'no-household' })
    expect(await readReceiptAction(photo)).toEqual({ ok: false, error: 'signed-out' })
    expect(generateObject).not.toHaveBeenCalled()
  })

  it('turns away a photo that is empty, too big or not a picture', async () => {
    const bad = [
      { ...photo, base64: '' },
      { ...photo, base64: 'a'.repeat(1_000_001) },
      { mimeType: 'application/pdf', base64: 'abcd' },
    ]
    for (const each of bad) {
      expect(await readReceiptAction(each as never)).toEqual({ ok: false, error: 'unreadable' })
    }
    expect(generateObject).not.toHaveBeenCalled()
  })
})

describe('Money data actions', () => {
  /** Signs in as ME, in a household, against an in-memory stand-in for the database. */
  const signInWithData = () => {
    const fake = createFakeSupabase()
    signIn({ sub: ME }, fake.client)
    return fake
  }

  const draft = {
    id: null,
    spentOn: '2026-12-14',
    description: 'Kopi',
    amountCents: 180,
    kind: 'spend' as const,
    categoryId: null,
    note: null,
  }

  it('saves a transaction into the household as the signed-in person', async () => {
    const fake = signInWithData()
    expect(await saveTransactionAction(draft)).toMatchObject({ ok: true })
    expect(fake.rows('money.transactions')).toEqual([
      expect.objectContaining({
        household_id: HOUSEHOLD,
        owner_id: ME,
        created_by: ME,
        description: 'Kopi',
      }),
    ])
  })

  it('logs a bill by percentage and a category’s usual split in the household', async () => {
    const fake = signInWithData()
    const saved = await saveCategoryAction({
      id: null,
      scope: 'us',
      name: 'Home',
      icon: null,
      parentId: null,
      monthlyBudgetCents: null,
      split: { personId: ME, percent: 65 },
    })
    expect(saved).toMatchObject({ ok: true })
    expect(fake.rows('money.categories')).toEqual([
      expect.objectContaining({ owner_id: null, split_person_id: ME, split_percent: 65 }),
    ])
    const bill = {
      id: '7b0f6f0e-6f0a-4c56-9a39-0d6a4c1f0b01',
      isNew: true,
      spentOn: '2026-12-14',
      description: 'Mortgage',
      amountCents: 200_000,
      overseas: null,
      categoryId: null,
      paidBy: ME,
      splitMode: 'percent' as const,
      customCents: 0,
      percentSplit: { personId: ME, percent: 65 },
      note: null,
    }
    expect(await saveSharedExpenseAction(bill)).toMatchObject({ ok: true })
    expect(fake.rows('money.shared_expenses')).toEqual([
      expect.objectContaining({ other_owes_cents: 70_000, other_owes_percent: 35 }),
    ])
    expect(await saveSharedExpenseAction(bill, 'someone-else')).toEqual({
      ok: false,
      error: 'signed-out',
    })
    const tooMuch = { ...bill, percentSplit: { personId: ME, percent: 165 } }
    expect(await saveSharedExpenseAction(tooMuch)).toEqual({ ok: false, error: 'invalid-input' })
  })

  it('keeps bills with friends: adds once however often it is sent, takes payments, deletes', async () => {
    const fake = withFriendBillFunction(signInWithData())
    const robin = '7b0f6f0e-6f0a-4c56-9a39-0d6a4c1f0a02'
    const bill = {
      id: '7b0f6f0e-6f0a-4c56-9a39-0d6a4c1f0a01',
      isNew: true,
      spentOn: '2026-12-14',
      description: 'Hotpot',
      note: null,
      amountCents: 6000,
      present: [ME, robin],
      payer: { kind: 'member' as const, id: ME },
      exact: null,
      newFriends: [{ id: robin, name: 'Robin' }],
      seen: null,
    }
    expect(await saveFriendBillAction(bill)).toMatchObject({ ok: true })
    expect(await saveFriendBillAction(bill)).toMatchObject({ ok: true })
    expect(fake.rows('money.friends')).toEqual([
      expect.objectContaining({ household_id: HOUSEHOLD, created_by: ME, name: 'Robin' }),
    ])
    expect(fake.rows('money.friend_bills')).toHaveLength(1)
    expect(fake.rows('money.friend_shares')).toEqual([
      expect.objectContaining({ friend_id: robin, member_id: ME, owes_cents: 3000 }),
    ])

    const { value: seen } = (await saveFriendBillAction(bill)) as { value: FriendBill }
    await saveFriendBillAction({ ...bill, isNew: false, amountCents: 8000, seen })
    expect(await saveFriendBillAction({ ...bill, isNew: false, note: 'mine', seen })).toEqual({
      ok: false,
      error: 'changed-meanwhile',
    })

    const payment = {
      id: '7b0f6f0e-6f0a-4c56-9a39-0d6a4c1f0a03',
      friendId: robin,
      memberId: ME,
      amountCents: 1000,
      paidOn: '2026-12-15',
      balanceCents: 3000,
      settles: [],
    }
    fake.onCall('money.record_friend_payment', ({ p_balance }) =>
      p_balance === 3000 ? 'saved' : 'changed-meanwhile',
    )
    fake.onCall('money.undo_friend_payment', () => 'saved')
    expect(await recordFriendPaymentAction(payment)).toMatchObject({ ok: true })
    expect(await recordFriendPaymentAction({ ...payment, balanceCents: 4000 })).toEqual({
      ok: false,
      error: 'changed-meanwhile',
    })
    expect(await undoFriendPaymentAction(payment.id)).toEqual({ ok: true, value: null })

    expect(await deleteFriendBillAction(bill.id)).toEqual({ ok: true, value: null })
    expect(fake.rows('money.friend_shares')[0]).toMatchObject({ is_deleted: true })
    expect(await saveFriendBillAction({ ...bill, id: 'not-a-uuid' })).toEqual({
      ok: false,
      error: 'invalid-input',
    })
  })

  it('saves, renames, groups and removes friends', async () => {
    const fake = signInWithData()
    const robin = {
      id: '7b0f6f0e-6f0a-4c56-9a39-0d6a4c1f0a02',
      isNew: true,
      name: 'Robin',
      paynowName: null,
    }
    await saveFriendAction(robin)
    await saveFriendAction({ ...robin, isNew: false, name: 'Robyn' })
    expect(fake.rows('money.friends')).toEqual([expect.objectContaining({ name: 'Robyn' })])

    const group = {
      id: '7b0f6f0e-6f0a-4c56-9a39-0d6a4c1f0a04',
      isNew: true,
      name: 'Crew',
      icon: '💃',
      friendIds: [robin.id],
      newFriends: [],
    }
    expect(await saveFriendGroupAction(group)).toMatchObject({ ok: true })
    expect(await deleteFriendGroupAction(group.id)).toEqual({ ok: true, value: null })

    expect(await setFriendRemovedAction(robin.id, true)).toEqual({ ok: true, value: null })
    expect(fake.rows('money.friends')[0]).toMatchObject({ is_deleted: true })
  })

  it('adds starter categories, then shows them in the overview for the phone’s date', async () => {
    signInWithData()
    expect(await addStarterCategoriesAction()).toMatchObject({ ok: true })
    const overview = await getMoneyOverviewAction({
      month: '2026-12',
      today: '2026-12-14T23:30:00',
    })
    expect(overview.mineCategories.length).toBeGreaterThan(0)
    expect(overview.usCategories.length).toBeGreaterThan(0)
  })

  it('adds and removes a stop on the split slider', async () => {
    const fake = signInWithData()
    await addStarterCategoriesAction()
    expect(fake.rows('money.split_presets')).toHaveLength(5)
    const added = await saveSplitPresetAction({ id: null, personId: ME, percent: 80 })
    expect(added).toMatchObject({ ok: true, value: { percent: 80 } })
    expect(await deleteSplitPresetAction(added.ok ? added.value.id : '')).toMatchObject({
      ok: true,
    })
    expect(fake.rows('money.split_presets').at(-1)).toMatchObject({ is_deleted: true })
    expect(await saveSplitPresetAction({ id: null, personId: ME, percent: 180 })).toEqual({
      ok: false,
      error: 'invalid-input',
    })
  })

  it('refuses input of the wrong shape before touching the database', async () => {
    signInWithData()
    const bad = { ...draft, amountCents: 'lots' } as unknown as typeof draft
    expect(await saveTransactionAction(bad)).toEqual({ ok: false, error: 'invalid-input' })
    expect(await deleteTransactionAction('')).toEqual({ ok: false, error: 'invalid-input' })
  })

  it('says signed out when nobody is', async () => {
    signIn(null)
    expect(await saveTransactionAction(draft)).toEqual({ ok: false, error: 'signed-out' })
    expect(await addStarterCategoriesAction()).toEqual({ ok: false, error: 'signed-out' })
  })

  it('says signed out for someone in no household', async () => {
    vi.mocked(getViewer).mockResolvedValue({ ok: false, error: 'no-household' })
    expect(await saveTransactionAction(draft)).toEqual({ ok: false, error: 'signed-out' })
  })

  it('still saves when the names could not be read', async () => {
    signInWithData()
    vi.mocked(getHubContext).mockResolvedValue(null)
    expect(await saveTransactionAction(draft)).toMatchObject({ ok: true })
  })

  it('throws for an overview with a bad date or nobody signed in', async () => {
    signInWithData()
    await expect(getMoneyOverviewAction({ month: '2026-12', today: 'today' })).rejects.toThrow(
      'not valid',
    )
    signIn(null)
    await expect(
      getMoneyOverviewAction({ month: '2026-12', today: '2026-12-14T10:00:00' }),
    ).rejects.toThrow('sign in again')
  })
})
