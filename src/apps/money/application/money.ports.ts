import type { Result } from '@/lib/result'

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

/**
 * Reads a photo of a receipt into its items. The Gemini adapter goes in `infrastructure/`
 * on top of `src/integrations/ai`; tests and the sample data use a fake.
 */
export type ReceiptReader = (
  image: Blob,
) => Promise<Result<ReceiptDraft, 'ai-unavailable' | 'unreadable'>>

/** The current time; a fixed clock in tests. */
export type Clock = () => Date
