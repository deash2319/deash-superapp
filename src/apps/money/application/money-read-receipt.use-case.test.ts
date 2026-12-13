import { describe, expect, it } from 'vitest'
import { readReceipt } from './money-read-receipt.use-case'
import type { ReceiptReader } from './money.ports'

const photo = new Blob(['jpeg'], { type: 'image/jpeg' })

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

  it('says when reading is not set up, the file is not a photo, or nothing was read', async () => {
    expect(await readReceipt({ reader: null })(photo)).toEqual({
      ok: false,
      error: 'ai-unavailable',
    })
    const empty: ReceiptReader = async () => ({
      ok: true,
      value: { description: null, servicePercent: null, gstPercent: null, lines: [] },
    })
    expect(await readReceipt({ reader: empty })(new Blob(['x'], { type: 'text/plain' }))).toEqual({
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
