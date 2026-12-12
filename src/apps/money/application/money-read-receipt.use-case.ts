import type { Result } from '@/lib/result'
import type { MoneyError } from '../domain/money.constants'
import type { ReceiptDraft, ReceiptReader } from './money.ports'

/** Largest photo sent to be read; phones' full-size photos are shrunk before this. */
export const MAX_RECEIPT_BYTES = 8 * 1024 * 1024

/**
 * Reads a receipt photo into items for Split. The result is only a starting point: every
 * line can be changed before the bill is added.
 */
export const readReceipt =
  ({ reader }: { reader: ReceiptReader | null }) =>
  async (image: Blob): Promise<Result<ReceiptDraft, MoneyError>> => {
    if (!reader) return { ok: false, error: 'ai-unavailable' }
    if (image.size === 0 || image.size > MAX_RECEIPT_BYTES || !image.type.startsWith('image/')) {
      return { ok: false, error: 'invalid-input' }
    }
    const read = await reader(image)
    if (!read.ok) {
      return {
        ok: false,
        error: read.error === 'ai-unavailable' ? 'ai-unavailable' : 'unreadable-receipt',
      }
    }
    const lines = read.value.lines.filter(
      (line) =>
        line.name.trim() !== '' && Number.isInteger(line.amountCents) && line.amountCents !== 0,
    )
    if (lines.length === 0) return { ok: false, error: 'unreadable-receipt' }
    return { ok: true, value: { ...read.value, lines } }
  }
