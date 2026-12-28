import type { Result } from '@/lib/result'
import type { MoneyError } from '../domain/money.constants'
import {
  RECEIPT_PHOTO_TYPES,
  type ReceiptDraft,
  type ReceiptPhoto,
  type ReceiptReader,
  type ReceiptReadError,
} from './money.ports'

/** Largest photo sent to be read, as base64. Server actions take about 1 MB. */
export const MAX_RECEIPT_BASE64 = 950_000

const READ_ERRORS: Record<ReceiptReadError, MoneyError> = {
  'ai-unavailable': 'ai-unavailable',
  'ai-busy': 'ai-busy',
  unreadable: 'unreadable-receipt',
  'signed-out': 'signed-out',
}

const isSendable = (photo: ReceiptPhoto) =>
  RECEIPT_PHOTO_TYPES.includes(photo.mimeType) &&
  photo.base64.length > 0 &&
  photo.base64.length <= MAX_RECEIPT_BASE64

/**
 * Reads a receipt photo into items for Split. The result is only a starting point: every
 * line can be changed before the bill is added.
 */
export const readReceipt =
  ({ reader }: { reader: ReceiptReader | null }) =>
  async (photo: ReceiptPhoto): Promise<Result<ReceiptDraft, MoneyError>> => {
    if (!reader) return { ok: false, error: 'ai-unavailable' }
    if (!isSendable(photo)) return { ok: false, error: 'invalid-input' }
    const read = await reader(photo)
    if (!read.ok) return { ok: false, error: READ_ERRORS[read.error] }
    const lines = read.value.lines.filter(
      (line) =>
        line.name.trim() !== '' && Number.isInteger(line.amountCents) && line.amountCents !== 0,
    )
    if (lines.length === 0) return { ok: false, error: 'unreadable-receipt' }
    return { ok: true, value: { ...read.value, lines } }
  }
