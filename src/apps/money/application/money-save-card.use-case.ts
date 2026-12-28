import type { Result } from '@/lib/result'
import {
  CARD_ISSUER_MAX,
  CARD_NAME_MAX,
  CARD_NOTES_MAX,
  CARD_REWARD_TYPES,
  CARD_TERMS_NOTES_MAX,
  isCardYear,
  isDayOfMonth,
  isLastFour,
  isMonth,
  isTermsUrl,
  looksLikeCardNumber,
  type CardRewardType,
  type MoneyCard,
} from '../domain/money-card.entity'
import { isDayKey } from '../domain/money-month.entity'
import { cleanNote, cleanText } from '../domain/money-text.entity'
import type { MoneyError } from '../domain/money.constants'
import type { CardRepository } from './money-card.repository'
import type { Clock, NewId } from './money.ports'

/** A card as the form sends it: empty fields are null. */
export type CardDraft = {
  id: string | null
  name: string
  issuer: string | null
  lastFour: string | null
  rewardType: CardRewardType
  expiryMonth: number | null
  expiryYear: number | null
  feeCheckMonth: number | null
  feeCheckDay: number | null
  billCheckDay: number | null
  termsUrl: string | null
  termsNotes: string | null
  /** `YYYY-MM-DD`. */
  termsCheckedOn: string | null
  notes: string | null
}

type SaveCardDeps = {
  cards: CardRepository
  /** The person signed in: a new card is theirs, and only their own cards can change. */
  viewerId: string
  newId: NewId
  now: Clock
}

const both = <T>(a: T | null, b: T | null) => (a === null) === (b === null)

/** The card the draft describes, or null when any part of it is not right. */
const readDraft = (draft: CardDraft) => {
  const name = cleanText(draft.name, CARD_NAME_MAX)
  const issuer = draft.issuer === null ? null : cleanText(draft.issuer, CARD_ISSUER_MAX)
  const lastFour = draft.lastFour === null ? null : draft.lastFour.trim()
  const termsUrl = draft.termsUrl === null ? null : draft.termsUrl.trim()
  const notes = cleanNote(draft.notes, CARD_NOTES_MAX)
  const termsNotes = cleanNote(draft.termsNotes, CARD_TERMS_NOTES_MAX)
  const isValid =
    name !== null &&
    (draft.issuer === null || issuer !== null) &&
    (lastFour === null || isLastFour(lastFour)) &&
    CARD_REWARD_TYPES.includes(draft.rewardType) &&
    both(draft.expiryMonth, draft.expiryYear) &&
    (draft.expiryMonth === null || isMonth(draft.expiryMonth)) &&
    (draft.expiryYear === null || isCardYear(draft.expiryYear)) &&
    both(draft.feeCheckMonth, draft.feeCheckDay) &&
    (draft.feeCheckMonth === null ||
      draft.feeCheckDay === null ||
      isDayOfMonth(draft.feeCheckMonth, draft.feeCheckDay)) &&
    (draft.billCheckDay === null ||
      (Number.isInteger(draft.billCheckDay) &&
        draft.billCheckDay >= 1 &&
        draft.billCheckDay <= 31)) &&
    (termsUrl === null || isTermsUrl(termsUrl)) &&
    notes !== undefined &&
    termsNotes !== undefined &&
    (draft.termsCheckedOn === null || isDayKey(draft.termsCheckedOn))
  if (!isValid) return null
  // A whole card number must never be stored, in any field.
  const texts = [name, issuer, notes, termsNotes, termsUrl]
  if (texts.some((text) => text !== null && looksLikeCardNumber(text))) return null
  return {
    name,
    issuer,
    lastFour,
    rewardType: draft.rewardType,
    expiry:
      draft.expiryMonth !== null && draft.expiryYear !== null
        ? { month: draft.expiryMonth, year: draft.expiryYear }
        : null,
    feeCheck:
      draft.feeCheckMonth !== null && draft.feeCheckDay !== null
        ? { month: draft.feeCheckMonth, day: draft.feeCheckDay }
        : null,
    billCheckDay: draft.billCheckDay,
    terms: { url: termsUrl, notes: termsNotes, checkedOn: draft.termsCheckedOn },
    notes,
  }
}

/**
 * Adds a card for the person signed in, or changes one of their own. The other person's cards
 * can be seen but not changed. Never stores a card number, even typed into a note.
 */
export const saveCard =
  ({ cards, viewerId, newId, now }: SaveCardDeps) =>
  async (draft: CardDraft): Promise<Result<MoneyCard, MoneyError>> => {
    const fields = readDraft(draft)
    if (!fields) return { ok: false, error: 'invalid-input' }
    const existing = draft.id ? await cards.findCard(draft.id) : null
    if (draft.id && !existing) return { ok: false, error: 'not-found' }
    if (existing && existing.ownerId !== viewerId) return { ok: false, error: 'not-yours' }
    const card: MoneyCard = {
      id: existing?.id ?? newId(),
      ownerId: existing?.ownerId ?? viewerId,
      createdAt: existing?.createdAt ?? now(),
      ...fields,
    }
    await cards.saveCard(card)
    return { ok: true, value: card }
  }
