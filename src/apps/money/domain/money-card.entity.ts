import { daysInMonth } from './money-card-date.entity'

/** What a card earns, so the MCC lists read as cashback, miles or points. */
export const CARD_REWARD_TYPES = ['cashback', 'miles', 'points', 'none'] as const
export type CardRewardType = (typeof CARD_REWARD_TYPES)[number]

export const CARD_REWARD_LABELS: Record<CardRewardType, string> = {
  cashback: 'Cashback',
  miles: 'Miles',
  points: 'Points',
  none: 'No rewards',
}

export const CARD_NAME_MAX = 40
export const CARD_ISSUER_MAX = 40
export const CARD_NOTES_MAX = 500
export const CARD_TERMS_NOTES_MAX = 2000
export const CARD_URL_MAX = 500
/** Expiry years a card can have: none older, and nothing a bank would print. */
export const CARD_YEAR_MIN = 2000
export const CARD_YEAR_MAX = 2100

/**
 * A credit or debit card one of you holds. It never holds the card number, only the last four
 * digits if you want them, and the expiry month and year printed on it. No security code.
 */
export type MoneyCard = {
  id: string
  /** Who holds the card. Both of you see it; only they change or remove it. */
  ownerId: string
  name: string
  issuer: string | null
  /** Four digits, or null. */
  lastFour: string | null
  rewardType: CardRewardType
  /** The month and year printed on the card; it works until that month ends. */
  expiry: { month: number; year: number } | null
  /** The day each year to ask the bank to waive the annual fee. */
  feeCheck: { month: number; day: number } | null
  /** The day each month to check the bill was paid; a short month uses its last day. */
  billCheckDay: number | null
  terms: {
    /** A link to the bank's terms, https only. */
    url: string | null
    notes: string | null
    /** `YYYY-MM-DD`, when someone last read them. */
    checkedOn: string | null
  }
  notes: string | null
  createdAt: Date
}

export const isLastFour = (value: string) => /^\d{4}$/.test(value)

export const isMonth = (value: number) => Number.isInteger(value) && value >= 1 && value <= 12

/** A day that exists in that month in some year: 29 February counts, 30 February does not. */
export const isDayOfMonth = (month: number, day: number) =>
  isMonth(month) && Number.isInteger(day) && day >= 1 && day <= daysInMonth(2024, month)

export const isCardYear = (value: number) =>
  Number.isInteger(value) && value >= CARD_YEAR_MIN && value <= CARD_YEAR_MAX

/** A link the app may show and open: https, with a host, and not too long. */
export const isTermsUrl = (value: string) => {
  if (value.length > CARD_URL_MAX) return false
  try {
    const url = new URL(value)
    return (
      url.protocol === 'https:' && url.hostname !== '' && url.username === '' && url.password === ''
    )
  } catch {
    return false
  }
}

/** The Luhn check every card number passes, so an order number or a phone number rarely trips it. */
const passesLuhn = (digits: string) => {
  let sum = 0
  for (let index = 0; index < digits.length; index += 1) {
    let digit = Number(digits[digits.length - 1 - index])
    if (index % 2 === 1) {
      digit *= 2
      if (digit > 9) digit -= 9
    }
    sum += digit
  }
  return sum % 10 === 0
}

/** How card numbers are written: one run of 13 to 19 digits, 4-4-4-4 style, or Amex's 4-6-5. */
const CARD_NUMBER_SHAPES = [
  /(?<!\d)\d{13,19}(?!\d)/g,
  /(?<!\d)\d{4}([ -])\d{4}\1\d{4}\1\d{1,7}(?!\d)/g,
  /(?<!\d)\d{4}([ -])\d{6}\1\d{5}(?!\d)/g,
]

/**
 * True when text holds what looks like a whole card number. The app refuses to save one, since
 * a card number should never sit in an app the two of you share.
 */
export const looksLikeCardNumber = (value: string) =>
  CARD_NUMBER_SHAPES.some((shape) =>
    [...value.matchAll(shape)].some((match) => {
      const digits = match[0].replace(/\D/g, '')
      return digits.length >= 13 && digits.length <= 19 && passesLuhn(digits)
    }),
  )

/** Cards in the order the screen lists them: yours first, then by name. */
export const sortCards = (cards: readonly MoneyCard[], viewerId: string) =>
  [...cards].sort(
    (a, b) =>
      Number(b.ownerId === viewerId) - Number(a.ownerId === viewerId) ||
      a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }) ||
      a.id.localeCompare(b.id),
  )

/** `HSBC Revolution ·· 1234`, or the name alone. */
export const cardLabel = (card: Pick<MoneyCard, 'name' | 'lastFour'>) =>
  card.lastFour ? `${card.name} ·· ${card.lastFour}` : card.name
