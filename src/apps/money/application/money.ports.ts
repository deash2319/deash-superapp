import type { Result } from '@/lib/result'
import type { DailyRates } from '../domain/money-currency.entity'

/** Makes the id for a new row, so a row has its id before it is saved anywhere. */
export type NewId = () => string

export type MoneyPerson = { id: string; name: string }

/**
 * The household as Money sees it: the person signed in, and the other member, if any.
 * Money assumes two people: on a shared bill, "the other person" is whoever didn't pay.
 */
export type MoneyPeople = { me: MoneyPerson; partner: MoneyPerson | null }

/** What a receipt photo was read as. Every value is a suggestion the person checks. */
export type ReceiptDraft = {
  description: string | null
  lines: { name: string; amountCents: number }[]
  servicePercent: number | null
  gstPercent: number | null
}

/** Photo types a receipt can be sent as. The phone shrinks every photo to a JPEG first. */
export const RECEIPT_PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const

/** A receipt photo ready to send: `base64` holds the bytes, with no `data:` prefix. */
export type ReceiptPhoto = { mimeType: (typeof RECEIPT_PHOTO_TYPES)[number]; base64: string }

/**
 * Why a photo could not be read: reading is not set up, Gemini is busy, the photo shows no
 * receipt, or nobody is signed in.
 */
export type ReceiptReadError = 'ai-unavailable' | 'ai-busy' | 'unreadable' | 'signed-out'

/**
 * Reads a photo of a receipt into its items. The real reader is the server action in
 * `server/money.actions.ts`, on top of `src/integrations/ai`; tests and the sample data use a fake.
 */
export type ReceiptReader = (photo: ReceiptPhoto) => Promise<Result<ReceiptDraft, ReceiptReadError>>

/**
 * Reads the newest daily exchange rates. The real one is in `server/money-rates.ts`, on top of
 * `src/integrations/exchange-rates`.
 *
 * @param day Today, `YYYY-MM-DD`.
 */
export type RatesReader = (day: string) => Promise<DailyRates>

/** The current time; a fixed clock in tests. */
export type Clock = () => Date
