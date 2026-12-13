import { beforeEach, describe, expect, it, vi } from 'vitest'
import { generateObject } from '@/integrations/ai/ai'
import { supabaseEnv } from '@/lib/supabase/env'
import { createClient } from '@/lib/supabase/server'
import { readReceiptAction } from './money.actions'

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
