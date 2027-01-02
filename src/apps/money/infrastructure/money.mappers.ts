/**
 * Mappers turn a database row (snake_case, as Supabase sends it) into a domain object
 * (camelCase, as the use cases expect), and back. Rows are checked with zod on the way in, so a
 * column that changed shape fails loudly here instead of showing wrong numbers on screen.
 */
import { z } from 'zod'
import type { MoneyCategory } from '../domain/money-category.entity'
import type {
  Friend,
  FriendBill,
  FriendGroup,
  FriendPayment,
  FriendShare,
} from '../domain/money-friend.entity'
import { OVERSEAS_CODES } from '../domain/money-currency.entity'
import type { MerchantRule } from '../domain/money-merchant-rule.entity'
import type { Pot, PotContribution } from '../domain/money-pot.entity'
import type { Scan, ScanItem } from '../domain/money-scan.entity'
import type { Settlement, SharedExpense, SplitItem } from '../domain/money-shared-expense.entity'
import type { SplitPreset } from '../domain/money-split-preset.entity'
import type { MoneyTransaction } from '../domain/money-transaction.entity'
import { MAX_SORT_TRIES, SPLIT_FOR, TRANSACTION_KINDS } from '../domain/money.constants'

/** Who is writing, and into which household; every insert needs both. */
export type RowOwner = { householdId: string; userId: string }

const id = z.string().min(1)
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
const cents = z.number().int()
/** Postgres `numeric` can arrive as text; percents are small, so a number is exact enough. */
const percent = z.coerce.number()
const optionalPercent = percent.nullable()
const timestamp = z.string().transform((text) => new Date(text))

/** Checks a list of rows and maps each one. */
export const mapRows = <S extends z.ZodType, T>(
  schema: S,
  rows: unknown,
  toDomain: (row: z.output<S>) => T,
): T[] => z.array(schema).parse(rows).map(toDomain)

// Categories ---------------------------------------------------------------------------------

export const categoryRowSchema = z.object({
  id,
  owner_id: id.nullable(),
  name: z.string(),
  icon: z.string().nullable(),
  parent_id: id.nullable(),
  monthly_budget_cents: cents.nullable(),
  position: z.number().int(),
  split_person_id: id.nullable(),
  split_percent: optionalPercent,
})

export const toCategory = (row: z.output<typeof categoryRowSchema>): MoneyCategory => ({
  id: row.id,
  ownerId: row.owner_id,
  name: row.name,
  icon: row.icon,
  parentId: row.parent_id,
  monthlyBudgetCents: row.monthly_budget_cents,
  position: row.position,
  split:
    row.split_person_id === null || row.split_percent === null
      ? null
      : { personId: row.split_person_id, percent: row.split_percent },
})

/** What can change on a category. Its owner never does (ADR-0008, enforced by a trigger). */
export const categoryChanges = (category: MoneyCategory) => ({
  name: category.name,
  icon: category.icon,
  parent_id: category.parentId,
  monthly_budget_cents: category.monthlyBudgetCents,
  position: category.position,
  split_person_id: category.split?.personId ?? null,
  split_percent: category.split?.percent ?? null,
})

export const categoryRow = (category: MoneyCategory, owner: RowOwner) => ({
  id: category.id,
  household_id: owner.householdId,
  owner_id: category.ownerId,
  created_by: owner.userId,
  ...categoryChanges(category),
})

// Mine: transactions -------------------------------------------------------------------------

export const transactionRowSchema = z.object({
  id,
  owner_id: id,
  spent_on: day,
  description: z.string(),
  amount_cents: cents,
  kind: z.enum(TRANSACTION_KINDS),
  category_id: id.nullable(),
  note: z.string().nullable(),
  source: z.enum(['app', 'statement']),
  source_ref: z.string().nullable(),
  created_at: timestamp,
})

export const toTransaction = (row: z.output<typeof transactionRowSchema>): MoneyTransaction => ({
  id: row.id,
  ownerId: row.owner_id,
  spentOn: row.spent_on,
  description: row.description,
  amountCents: row.amount_cents,
  kind: row.kind,
  categoryId: row.category_id,
  note: row.note,
  source: row.source,
  sourceRef: row.source_ref,
  createdAt: row.created_at,
})

/** What an edit may change. Owner, source and when it was added stay as they were. */
export const transactionChanges = (transaction: MoneyTransaction) => ({
  spent_on: transaction.spentOn,
  description: transaction.description,
  amount_cents: transaction.amountCents,
  kind: transaction.kind,
  category_id: transaction.categoryId,
  note: transaction.note,
})

export const transactionRow = (transaction: MoneyTransaction, owner: RowOwner) => ({
  id: transaction.id,
  household_id: owner.householdId,
  owner_id: transaction.ownerId,
  created_by: owner.userId,
  created_at: transaction.createdAt.toISOString(),
  source: transaction.source,
  source_ref: transaction.sourceRef,
  ...transactionChanges(transaction),
})

// Mine: merchant rules -----------------------------------------------------------------------

export const merchantRuleRowSchema = z.object({
  id,
  owner_id: id,
  match: z.string(),
  category_id: id,
})

export const toMerchantRule = (row: z.output<typeof merchantRuleRowSchema>): MerchantRule => ({
  id: row.id,
  ownerId: row.owner_id,
  match: row.match,
  categoryId: row.category_id,
})

export const merchantRuleRow = (rule: MerchantRule, owner: RowOwner) => ({
  id: rule.id,
  household_id: owner.householdId,
  owner_id: rule.ownerId,
  created_by: owner.userId,
  match: rule.match,
  category_id: rule.categoryId,
})

// Us: shared expenses and their items --------------------------------------------------------

export const sharedExpenseRowSchema = z.object({
  id,
  spent_on: day,
  description: z.string(),
  amount_cents: cents,
  original_currency: z.enum(OVERSEAS_CODES).nullable(),
  original_amount: cents.nullable(),
  original_rate: z.coerce.number().nullable(),
  is_estimate: z.boolean(),
  category_id: id.nullable(),
  category_set_by: z.enum(['person', 'auto']).nullable(),
  sort_tries: z.number().int().nullable(),
  paid_by: id,
  other_owes_cents: cents,
  other_owes_percent: optionalPercent,
  service_percent: optionalPercent,
  gst_percent: optionalPercent,
  settled_by: id.nullable(),
  scan_id: id.nullable(),
  note: z.string().nullable(),
  created_by: id.nullable(),
  created_at: timestamp,
})

export const splitItemRowSchema = z.object({
  id,
  expense_id: id,
  name: z.string(),
  amount_cents: cents,
  for_whom: z.enum(SPLIT_FOR),
  position: z.number().int(),
})

export const toSplitItem = (row: z.output<typeof splitItemRowSchema>): SplitItem => ({
  id: row.id,
  name: row.name,
  amountCents: row.amount_cents,
  forWhom: row.for_whom,
  position: row.position,
})

/** An expense row with its items; items come from their own table, in order. */
export const toSharedExpense = (
  row: z.output<typeof sharedExpenseRowSchema>,
  items: readonly SplitItem[],
): SharedExpense => ({
  id: row.id,
  spentOn: row.spent_on,
  description: row.description,
  amountCents: row.amount_cents,
  overseas:
    row.original_currency !== null && row.original_amount !== null
      ? {
          currency: row.original_currency,
          amount: row.original_amount,
          rate: row.original_rate,
          isEstimate: row.is_estimate,
        }
      : null,
  categoryId: row.category_id,
  sortedBy: row.category_set_by,
  isToSort: row.category_id === null && row.sort_tries !== null && row.sort_tries < MAX_SORT_TRIES,
  paidBy: row.paid_by,
  otherOwesCents: row.other_owes_cents,
  otherOwesPercent: row.other_owes_percent,
  servicePercent: row.service_percent,
  gstPercent: row.gst_percent,
  items: [...items].sort((a, b) => a.position - b.position),
  settledBy: row.settled_by,
  scanId: row.scan_id,
  note: row.note,
  // Every row is added by a signed-in person; the payer stands in if that was ever lost.
  createdBy: row.created_by ?? row.paid_by,
  createdAt: row.created_at,
})

export const sharedExpenseChanges = (expense: SharedExpense) => ({
  original_currency: expense.overseas?.currency ?? null,
  original_amount: expense.overseas?.amount ?? null,
  original_rate: expense.overseas?.rate ?? null,
  is_estimate: expense.overseas?.isEstimate ?? false,
  spent_on: expense.spentOn,
  description: expense.description,
  amount_cents: expense.amountCents,
  category_id: expense.categoryId,
  paid_by: expense.paidBy,
  other_owes_cents: expense.otherOwesCents,
  other_owes_percent: expense.otherOwesPercent,
  service_percent: expense.servicePercent,
  gst_percent: expense.gstPercent,
  note: expense.note,
})

/** All that is ever changed on a receipt's part itself; the receipt has the rest. */
export const scannedExpenseChanges = ({ categoryId, note }: SharedExpense) => ({
  category_id: categoryId,
  note,
})

export const sharedExpenseRow = (expense: SharedExpense, owner: RowOwner) => ({
  id: expense.id,
  household_id: owner.householdId,
  created_by: owner.userId,
  created_at: expense.createdAt.toISOString(),
  ...sharedExpenseChanges(expense),
})

export const splitItemChanges = (item: SplitItem) => ({
  name: item.name,
  amount_cents: item.amountCents,
  for_whom: item.forWhom,
  position: item.position,
})

export const splitItemRow = (item: SplitItem, expenseId: string, owner: RowOwner) => ({
  id: item.id,
  household_id: owner.householdId,
  expense_id: expenseId,
  created_by: owner.userId,
  ...splitItemChanges(item),
})

// Us: the split slider's stops ---------------------------------------------------------------

export const splitPresetRowSchema = z.object({ id, person_id: id, percent })

export const toSplitPreset = (row: z.output<typeof splitPresetRowSchema>): SplitPreset => ({
  id: row.id,
  personId: row.person_id,
  percent: row.percent,
})

export const splitPresetChanges = (preset: SplitPreset) => ({
  person_id: preset.personId,
  percent: preset.percent,
})

export const splitPresetRow = (preset: SplitPreset, owner: RowOwner) => ({
  id: preset.id,
  household_id: owner.householdId,
  created_by: owner.userId,
  ...splitPresetChanges(preset),
})

// Us: settling up ----------------------------------------------------------------------------

export const settlementRowSchema = z.object({
  id,
  from_id: id,
  to_id: id,
  amount_cents: cents,
  settled_on: day,
  note: z.string().nullable(),
  created_at: timestamp,
})

export const toSettlement = (row: z.output<typeof settlementRowSchema>): Settlement => ({
  id: row.id,
  fromId: row.from_id,
  toId: row.to_id,
  amountCents: row.amount_cents,
  settledOn: row.settled_on,
  note: row.note,
  createdAt: row.created_at,
})

// Pots ---------------------------------------------------------------------------------------

export const potRowSchema = z.object({
  id,
  name: z.string(),
  target_cents: cents,
  target_on: day.nullable(),
  created_at: timestamp,
})

export const toPot = (row: z.output<typeof potRowSchema>): Pot => ({
  id: row.id,
  name: row.name,
  targetCents: row.target_cents,
  targetOn: row.target_on,
  createdAt: row.created_at,
})

export const potChanges = (pot: Pot) => ({
  name: pot.name,
  target_cents: pot.targetCents,
  target_on: pot.targetOn,
})

export const potRow = (pot: Pot, owner: RowOwner) => ({
  id: pot.id,
  household_id: owner.householdId,
  created_by: owner.userId,
  created_at: pot.createdAt.toISOString(),
  ...potChanges(pot),
})

export const potContributionRowSchema = z.object({
  id,
  pot_id: id,
  member_id: id,
  amount_cents: cents,
  added_on: day,
  note: z.string().nullable(),
  created_at: timestamp,
})

export const toPotContribution = (
  row: z.output<typeof potContributionRowSchema>,
): PotContribution => ({
  id: row.id,
  potId: row.pot_id,
  memberId: row.member_id,
  amountCents: row.amount_cents,
  addedOn: row.added_on,
  note: row.note,
  createdAt: row.created_at,
})

export const potContributionChanges = (contribution: PotContribution) => ({
  amount_cents: contribution.amountCents,
  added_on: contribution.addedOn,
  note: contribution.note,
})

export const potContributionRow = (contribution: PotContribution, owner: RowOwner) => ({
  id: contribution.id,
  household_id: owner.householdId,
  pot_id: contribution.potId,
  member_id: contribution.memberId,
  created_by: owner.userId,
  created_at: contribution.createdAt.toISOString(),
  ...potContributionChanges(contribution),
})

// Friends -------------------------------------------------------------------------------------

export const friendRowSchema = z.object({
  id,
  name: z.string(),
  colour: z.number().int(),
  paynow_name: z.string().nullable(),
  is_deleted: z.boolean(),
  created_at: timestamp,
})

/** A removed friend is still read, as old bills name them. */
export const toFriend = (row: z.output<typeof friendRowSchema>): Friend => ({
  id: row.id,
  name: row.name,
  colour: row.colour,
  paynowName: row.paynow_name,
  isRemoved: row.is_deleted,
  createdAt: row.created_at,
})

export const friendChanges = (friend: Friend) => ({
  name: friend.name,
  colour: friend.colour,
  paynow_name: friend.paynowName,
})

export const friendRow = (friend: Friend, owner: RowOwner) => ({
  id: friend.id,
  household_id: owner.householdId,
  created_by: owner.userId,
  created_at: friend.createdAt.toISOString(),
  ...friendChanges(friend),
})

export const friendGroupRowSchema = z.object({
  id,
  name: z.string(),
  icon: z.string(),
  created_at: timestamp,
})

export const friendGroupMemberRowSchema = z.object({ id, group_id: id, friend_id: id })

export const friendGroupChanges = (group: FriendGroup) => ({ name: group.name, icon: group.icon })

export const friendGroupRow = (group: FriendGroup, owner: RowOwner) => ({
  id: group.id,
  household_id: owner.householdId,
  created_by: owner.userId,
  created_at: group.createdAt.toISOString(),
  ...friendGroupChanges(group),
})

export const friendGroupMemberRow = (groupId: string, friendId: string, owner: RowOwner) => ({
  household_id: owner.householdId,
  group_id: groupId,
  friend_id: friendId,
  created_by: owner.userId,
})

const direction = z.enum(['to-member', 'to-friend'])

export const friendPaymentRowSchema = z.object({
  id,
  friend_id: id,
  member_id: id,
  direction,
  amount_cents: cents,
  paid_on: day,
  created_at: timestamp,
})

export const toFriendPayment = (row: z.output<typeof friendPaymentRowSchema>): FriendPayment => ({
  id: row.id,
  friendId: row.friend_id,
  memberId: row.member_id,
  direction: row.direction,
  amountCents: row.amount_cents,
  paidOn: row.paid_on,
  createdAt: row.created_at,
})

export const friendBillRowSchema = z
  .object({
    id,
    owed_to: id.nullable(),
    paid_by_friend: id.nullable(),
    spent_on: day,
    description: z.string(),
    note: z.string().nullable(),
    amount_cents: cents.nullable(),
    present: z.array(id).nullable(),
    scan_id: id.nullable(),
    created_by: id.nullable(),
    created_at: timestamp,
  })
  .transform(({ owed_to, paid_by_friend, ...row }, context) => {
    if (paid_by_friend) return { ...row, payer: { kind: 'friend' as const, id: paid_by_friend } }
    if (owed_to) return { ...row, payer: { kind: 'member' as const, id: owed_to } }
    context.addIssue({ code: 'custom', message: 'a bill that nobody paid' })
    return z.NEVER
  })

export const friendShareRowSchema = z.object({
  id,
  bill_id: id,
  friend_id: id,
  member_id: id,
  direction,
  owes_cents: cents,
  settled_by: id.nullable(),
  position: z.number().int(),
})

export const toFriendShare = (row: z.output<typeof friendShareRowSchema>): FriendShare => ({
  id: row.id,
  friendId: row.friend_id,
  memberId: row.member_id,
  direction: row.direction,
  owesCents: row.owes_cents,
  settledBy: row.settled_by,
  position: row.position,
})

/** A bill row with its shares; they come from their own table, in order. */
export const toFriendBill = (
  row: z.output<typeof friendBillRowSchema>,
  shares: readonly FriendShare[],
): FriendBill => ({
  id: row.id,
  payer: row.payer,
  spentOn: row.spent_on,
  description: row.description,
  note: row.note,
  amountCents: row.amount_cents,
  present: row.present,
  shares: [...shares].sort((a, b) => a.position - b.position),
  scanId: row.scan_id,
  createdBy: row.created_by ?? row.payer.id,
  createdAt: row.created_at,
})

/** What `money.save_friend_bill` takes; the database fills in who added a new one. */
export const friendBillRow = (bill: FriendBill, owner: RowOwner) => ({
  id: bill.id,
  household_id: owner.householdId,
  owed_to: bill.payer.kind === 'member' ? bill.payer.id : null,
  paid_by_friend: bill.payer.kind === 'friend' ? bill.payer.id : null,
  spent_on: bill.spentOn,
  description: bill.description,
  note: bill.note,
  amount_cents: bill.amountCents,
  present: bill.present,
  created_at: bill.createdAt.toISOString(),
})

/** What settled a share is left out: only a payment, or undoing one, changes that. */
export const friendShareRow = (share: FriendShare) => ({
  id: share.id,
  friend_id: share.friendId,
  member_id: share.memberId,
  direction: share.direction,
  owes_cents: share.owesCents,
  position: share.position,
})

// Receipts with friends -----------------------------------------------------------------------

export const scanRowSchema = z
  .object({
    id,
    spent_on: day,
    description: z.string(),
    paid_by: id.nullable(),
    paid_by_friend: id.nullable(),
    service_percent: percent,
    gst_percent: percent,
    present: z.array(id),
    created_by: id.nullable(),
    created_at: timestamp,
  })
  .transform(({ paid_by, paid_by_friend, ...row }, context) => {
    if (paid_by_friend) return { ...row, payer: { kind: 'friend' as const, id: paid_by_friend } }
    if (paid_by) return { ...row, payer: { kind: 'member' as const, id: paid_by } }
    context.addIssue({ code: 'custom', message: 'a receipt that nobody paid' })
    return z.NEVER
  })

export const scanItemRowSchema = z.object({
  id,
  name: z.string(),
  amount_cents: cents,
  had: z.array(id),
  position: z.number().int(),
})

export const toScanItem = (row: z.output<typeof scanItemRowSchema>): ScanItem => ({
  id: row.id,
  name: row.name,
  amountCents: row.amount_cents,
  had: row.had,
  position: row.position,
})

/** A receipt row with its items; they come from their own table, in order. */
export const toScan = (row: z.output<typeof scanRowSchema>, items: readonly ScanItem[]): Scan => ({
  id: row.id,
  spentOn: row.spent_on,
  description: row.description,
  payer: row.payer,
  servicePercent: row.service_percent,
  gstPercent: row.gst_percent,
  present: row.present,
  items: [...items].sort((a, b) => a.position - b.position),
  createdBy: row.created_by ?? row.payer.id,
  createdAt: row.created_at,
})

export const scanRow = (scan: Scan, owner: RowOwner) => ({
  id: scan.id,
  household_id: owner.householdId,
  spent_on: scan.spentOn,
  description: scan.description,
  paid_by: scan.payer.kind === 'member' ? scan.payer.id : null,
  paid_by_friend: scan.payer.kind === 'friend' ? scan.payer.id : null,
  service_percent: scan.servicePercent,
  gst_percent: scan.gstPercent,
  present: scan.present,
  created_at: scan.createdAt.toISOString(),
})

export const scanItemRow = (item: ScanItem) => ({
  id: item.id,
  name: item.name,
  amount_cents: item.amountCents,
  had: item.had,
  position: item.position,
})
