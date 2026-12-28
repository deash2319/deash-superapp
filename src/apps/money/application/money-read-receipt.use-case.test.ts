import { describe, expect, it } from 'vitest'
import { MAX_RECEIPT_BASE64, readReceipt } from './money-read-receipt.use-case'
import type { ReceiptPhoto, ReceiptReader } from './money.ports'

const photo: ReceiptPhoto = { mimeType: 'image/jpeg', base64: 'abcd' }

describe('readReceipt', () => {
  it('passes on the items read, dropping blank and zero lines', async () => {
    const reader: ReceiptReader = async () => ({
      ok: true,
      value: {
        description: 'Jumbo',
        servicePercent: 10,
        gstPercent: 9,
        lines: [
          { name: 'Chilli crab', amountCents: 6800 },
          { name: ' ', amountCents: 100 },
          { name: 'Napkins', amountCents: 0 },
        ],
      },
    })
    const result = await readReceipt({ reader })(photo)
    expect(result.ok && result.value.lines).toEqual([{ name: 'Chilli crab', amountCents: 6800 }])
  })

  it('says when Gemini is busy or nobody is signed in', async () => {
    const busy: ReceiptReader = async () => ({ ok: false, error: 'ai-busy' })
    expect(await readReceipt({ reader: busy })(photo)).toEqual({ ok: false, error: 'ai-busy' })
    const signedOut: ReceiptReader = async () => ({ ok: false, error: 'signed-out' })
    expect(await readReceipt({ reader: signedOut })(photo)).toEqual({
      ok: false,
      error: 'signed-out',
    })
  })

  it('refuses a photo too big to send', async () => {
    const reader: ReceiptReader = async () => ({ ok: false, error: 'unreadable' })
    const huge = { ...photo, base64: 'a'.repeat(MAX_RECEIPT_BASE64 + 1) }
    expect(await readReceipt({ reader })(huge)).toEqual({ ok: false, error: 'invalid-input' })
  })

  it('says when reading is not set up, the photo is empty, or nothing was read', async () => {
    expect(await readReceipt({ reader: null })(photo)).toEqual({
      ok: false,
      error: 'ai-unavailable',
    })
    const empty: ReceiptReader = async () => ({
      ok: true,
      value: { description: null, servicePercent: null, gstPercent: null, lines: [] },
    })
    expect(await readReceipt({ reader: empty })({ ...photo, base64: '' })).toEqual({
      ok: false,
      error: 'invalid-input',
    })
    expect(await readReceipt({ reader: empty })(photo)).toEqual({
      ok: false,
      error: 'unreadable-receipt',
    })
    const failing: ReceiptReader = async () => ({ ok: false, error: 'unreadable' })
    expect(await readReceipt({ reader: failing })(photo)).toEqual({
      ok: false,
      error: 'unreadable-receipt',
    })
  })
})
