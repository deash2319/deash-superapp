/**
 * Rows of `money.cards`, `money.card_mcc_rules` and `money.card_checks` into domain objects and
 * back, checked with zod on the way in, like `money.mappers.ts` does for the rest of Money.
 */
import { z } from 'zod'
import { CARD_CHECK_KINDS, type CardCheck } from '../domain/money-card-check.entity'
import { CARD_REWARD_TYPES, type MoneyCard } from '../domain/money-card.entity'
import { MCC_LISTS, type MccRule } from '../domain/money-mcc.entity'
import type { RowOwner } from './money.mappers'

const id = z.string().min(1)
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
const small = z.number().int()
const timestamp = z.string().transform((text) => new Date(text))

export const CARD_COLUMNS =
  'id, owner_id, name, issuer, last_four, reward_type, expiry_month, expiry_year, ' +
  'fee_check_month, fee_check_day, bill_check_day, terms_url, terms_notes, terms_checked_on, ' +
  'notes, created_at'

export const cardRowSchema = z.object({
  id,
  owner_id: id,
  name: z.string(),
  issuer: z.string().nullable(),
  last_four: z.string().nullable(),
  reward_type: z.enum(CARD_REWARD_TYPES),
  expiry_month: small.nullable(),
  expiry_year: small.nullable(),
  fee_check_month: small.nullable(),
  fee_check_day: small.nullable(),
  bill_check_day: small.nullable(),
  terms_url: z.string().nullable(),
  terms_notes: z.string().nullable(),
  terms_checked_on: day.nullable(),
  notes: z.string().nullable(),
  created_at: timestamp,
})

export const toCard = (row: z.output<typeof cardRowSchema>): MoneyCard => ({
  id: row.id,
  ownerId: row.owner_id,
  name: row.name,
  issuer: row.issuer,
  lastFour: row.last_four,
  rewardType: row.reward_type,
  expiry:
    row.expiry_month !== null && row.expiry_year !== null
      ? { month: row.expiry_month, year: row.expiry_year }
      : null,
  feeCheck:
    row.fee_check_month !== null && row.fee_check_day !== null
      ? { month: row.fee_check_month, day: row.fee_check_day }
      : null,
  billCheckDay: row.bill_check_day,
  terms: { url: row.terms_url, notes: row.terms_notes, checkedOn: row.terms_checked_on },
  notes: row.notes,
  createdAt: row.created_at,
})

/** The columns an edit may change: never who holds the card or when it was added. */
export const cardChanges = (card: MoneyCard) => ({
  name: card.name,
  issuer: card.issuer,
  last_four: card.lastFour,
  reward_type: card.rewardType,
  expiry_month: card.expiry?.month ?? null,
  expiry_year: card.expiry?.year ?? null,
  fee_check_month: card.feeCheck?.month ?? null,
  fee_check_day: card.feeCheck?.day ?? null,
  bill_check_day: card.billCheckDay,
  terms_url: card.terms.url,
  terms_notes: card.terms.notes,
  terms_checked_on: card.terms.checkedOn,
  notes: card.notes,
})

export const cardRow = (card: MoneyCard, owner: RowOwner) => ({
  id: card.id,
  household_id: owner.householdId,
  owner_id: card.ownerId,
  created_by: owner.userId,
  created_at: card.createdAt.toISOString(),
  ...cardChanges(card),
})

export const MCC_RULE_COLUMNS = 'id, card_id, list, mcc_from, mcc_to, note, created_at'

export const mccRuleRowSchema = z.object({
  id,
  card_id: id,
  list: z.enum(MCC_LISTS),
  mcc_from: small,
  mcc_to: small,
  note: z.string().nullable(),
  created_at: timestamp,
})

export const toMccRule = (row: z.output<typeof mccRuleRowSchema>): MccRule => ({
  id: row.id,
  cardId: row.card_id,
  list: row.list,
  from: row.mcc_from,
  to: row.mcc_to,
  note: row.note,
  createdAt: row.created_at,
})

export const mccRuleRow = (rule: MccRule, owner: RowOwner) => ({
  id: rule.id,
  household_id: owner.householdId,
  card_id: rule.cardId,
  list: rule.list,
  mcc_from: rule.from,
  mcc_to: rule.to,
  note: rule.note,
  created_by: owner.userId,
  created_at: rule.createdAt.toISOString(),
})

export const CARD_CHECK_COLUMNS = 'id, card_id, kind, period, done_by, created_at'

export const cardCheckRowSchema = z.object({
  id,
  card_id: id,
  kind: z.enum(CARD_CHECK_KINDS),
  period: z.string(),
  done_by: id,
  created_at: timestamp,
})

export const toCardCheck = (row: z.output<typeof cardCheckRowSchema>): CardCheck => ({
  id: row.id,
  cardId: row.card_id,
  kind: row.kind,
  period: row.period,
  doneBy: row.done_by,
  doneAt: row.created_at,
})

export const cardCheckRow = (check: CardCheck, owner: RowOwner) => ({
  id: check.id,
  household_id: owner.householdId,
  card_id: check.cardId,
  kind: check.kind,
  period: check.period,
  done_by: check.doneBy,
  created_by: owner.userId,
  created_at: check.doneAt.toISOString(),
})
