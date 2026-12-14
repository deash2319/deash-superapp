import { beforeEach, describe, expect, it, vi } from 'vitest'
import { generateObject } from '@/integrations/ai/ai'
import { supabaseEnv } from '@/lib/supabase/env'
import { createClient } from '@/lib/supabase/server'
import { createFakeSupabase } from '../infrastructure/money-supabase.fake'
import {
  addStarterCategoriesAction,
  deleteTransactionAction,
  getMoneyOverviewAction,
  readReceiptAction,
  saveTransactionAction,
} from './money.actions'

vi.mock('@/integrations/ai/ai', () => ({ generateObject: vi.fn() }))
vi.mock('@/lib/supabase/env', () => ({ supabaseEnv: vi.fn() }))
vi.mock('@/lib/supabase/server', () => ({ createClient: vi.fn() }))

const signIn = (claims: object | null) => {
  vi.mocked(supabaseEnv).mockReturnValue({ url: 'https://x.supabase.co', key: 'k' } as never)
  vi.mocked(createClient).mockResolvedValue({
    auth: { getClaims: async () => ({ data: claims ? { claims } : null }) },
  } as never)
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
    vi.mocked(supabaseEnv).mockReturnValue(null as never)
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
  const ME = 'user-me'
  const HOUSEHOLD = 'household-1'

  /** Signs in as ME, in a household, against an in-memory stand-in for the database. */
  const signInWithData = () => {
    const fake = createFakeSupabase({
      'core.household_members': [
        { household_id: HOUSEHOLD, user_id: ME, created_at: '2026-01-01', is_deleted: false },
      ],
      'core.profiles': [{ id: ME, display_name: 'Deon', is_deleted: false }],
    })
    vi.mocked(supabaseEnv).mockReturnValue({ url: 'https://x.supabase.co', key: 'k' } as never)
    vi.mocked(createClient).mockResolvedValue({
      ...fake.client,
      schema: fake.client.schema,
      auth: { getClaims: async () => ({ data: { claims: { sub: ME } } }) },
    } as never)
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

  it('refuses input of the wrong shape before touching the database', async () => {
    signInWithData()
    const bad = { ...draft, amountCents: 'lots' } as unknown as typeof draft
    expect(await saveTransactionAction(bad)).toEqual({ ok: false, error: 'invalid-input' })
    expect(await deleteTransactionAction('')).toEqual({ ok: false, error: 'invalid-input' })
  })

  it('says signed out when nobody is, or Supabase is not set up', async () => {
    signIn(null)
    expect(await saveTransactionAction(draft)).toEqual({ ok: false, error: 'signed-out' })
    vi.mocked(supabaseEnv).mockReturnValue(null)
    expect(await addStarterCategoriesAction()).toEqual({ ok: false, error: 'signed-out' })
  })

  it('says signed out for someone in no household', async () => {
    vi.mocked(supabaseEnv).mockReturnValue({ url: 'https://x.supabase.co', key: 'k' } as never)
    vi.mocked(createClient).mockResolvedValue({
      ...createFakeSupabase().client,
      auth: { getClaims: async () => ({ data: { claims: { sub: ME } } }) },
    } as never)
    expect(await saveTransactionAction(draft)).toEqual({ ok: false, error: 'signed-out' })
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
