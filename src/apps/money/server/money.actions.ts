'use server'

import { z } from 'zod'
import { generateObject, type AiError } from '@/integrations/ai/ai'
import type { Result } from '@/lib/result'
import { getViewer } from '@/lib/auth/viewer'
import type { PotMoveInput } from '../application/money-add-to-pot.use-case'
import type { CategoriseInput } from '../application/money-categorise-transaction.use-case'
import type { MoneyOverview } from '../application/money-get-overview.use-case'
import type { FriendPaymentInput } from '../application/money-record-friend-payment.use-case'
import type { CategoryDraft } from '../application/money-save-category.use-case'
import type { FriendBillDraft } from '../application/money-save-friend-bill.use-case'
import type { FriendDraft } from '../application/money-save-friend.use-case'
import type { FriendGroupDraft } from '../application/money-save-friend-group.use-case'
import type { PotDraft } from '../application/money-save-pot.use-case'
import type { ScanDraft } from '../application/money-save-scan.use-case'
import type { SplitPresetDraft } from '../application/money-save-split-preset.use-case'
import type { TransactionDraft } from '../application/money-save-transaction.use-case'
import type { SettleUpInput } from '../application/money-settle-up.use-case'
import {
  RECEIPT_PHOTO_TYPES,
  type ReceiptDraft,
  type ReceiptPhoto,
  type ReceiptReader,
  type ReceiptReadError,
} from '../application/money.ports'
import { billVersionSchema, type BillVersion } from '../domain/money-bill-version.entity'
import { fromLocalDateTime } from '../domain/money-month.entity'
import {
  sharedExpenseDraftSchema,
  type SharedExpenseDraft,
} from '../domain/money-shared-expense-draft.entity'
import type { FriendBill } from '../domain/money-friend.entity'
import type { Scan, ScanItem } from '../domain/money-scan.entity'
import {
  MAX_BILL_VERSIONS,
  MAX_FRIENDS_ON_BILL,
  MAX_SCAN_ITEMS,
  TRANSACTION_KINDS,
  type MoneyError,
} from '../domain/money.constants'
import type { MoneyContainer } from './money.container'
import { getSignedInMoney } from './money.queries'

const SYSTEM = `You read restaurant and shop receipts from Singapore for a bill-splitting app.
List every item that was charged, with its line total in dollars as printed (quantity included).
Leave out subtotals, totals, service charge, GST, rounding, payment and change lines.
A discount or a refund is its own item with a negative price.
Set hasService when the receipt adds a service charge, with its percent (usually 10).
Set hasGst when it adds GST on top of the prices, with its percent (9 since 2024).
place is the restaurant or shop name as printed, or an empty string if none.
If the photo is not a receipt, set isReceipt to false and leave items empty.`

const price = z.number().min(-100_000).max(100_000)
const percent = z.number().min(0).max(30)

/** What Gemini is asked for. No nulls, so the schema stays inside what Gemini reads well. */
const aiReceiptSchema = z.object({
  isReceipt: z.boolean(),
  place: z.string().max(200),
  items: z.array(z.object({ name: z.string().max(200), price })).max(60),
  hasService: z.boolean(),
  servicePercent: percent,
  hasGst: z.boolean(),
  gstPercent: percent,
})

type AiReceipt = z.output<typeof aiReceiptSchema>

const clip = (text: string, max: number) => text.trim().slice(0, max)
const roundPercent = (value: number) => Math.round(value * 100) / 100

/** Turns Gemini's answer into a draft for Split: cents, tidy names, and no empty lines. */
const toReceiptDraft = (ai: AiReceipt): ReceiptDraft => ({
  description: clip(ai.place, 120) || null,
  lines: ai.items
    .map((item) => ({ name: clip(item.name, 120), amountCents: Math.round(item.price * 100) }))
    .filter((line) => line.name !== '' && line.amountCents !== 0),
  servicePercent: ai.hasService ? roundPercent(ai.servicePercent) : 0,
  gstPercent: ai.hasGst ? roundPercent(ai.gstPercent) : 0,
})

const ERRORS: Record<AiError['kind'], ReceiptReadError> = {
  'not-configured': 'ai-unavailable',
  'rate-limited': 'ai-busy',
  blocked: 'unreadable',
  'invalid-output': 'unreadable',
  failed: 'unreadable',
}

/** The real reader: Gemini through the shared AI helper (ADR-0002). */
const geminiReadReceipt = async (
  photo: ReceiptPhoto,
): Promise<Result<ReceiptDraft, ReceiptReadError>> => {
  const result = await generateObject({
    task: 'money-receipt',
    system: SYSTEM,
    messages: [{ role: 'user', text: 'Read the items on this receipt.', images: [photo] }],
    schema: aiReceiptSchema,
  })
  if (!result.ok) {
    console.error('money receipt read failed', result.error.kind, result.error.detail ?? '')
    return { ok: false, error: ERRORS[result.error.kind] }
  }
  if (!result.value.isReceipt) return { ok: false, error: 'unreadable' }
  return { ok: true, value: toReceiptDraft(result.value) }
}

const photoSchema = z.object({
  mimeType: z.enum(RECEIPT_PHOTO_TYPES),
  base64: z.string().min(1).max(1_000_000),
})

const isSignedIn = async () => (await getViewer()).ok

/**
 * Reads a receipt photo into items for Split. Runs on the server so the API key never reaches
 * the browser; only signed-in household members can use it.
 */
export const readReceiptAction: ReceiptReader = async (photo) => {
  const parsed = photoSchema.safeParse(photo)
  if (!parsed.success) return { ok: false, error: 'unreadable' }
  if (!(await isSignedIn())) return { ok: false, error: 'signed-out' }
  return geminiReadReceipt(parsed.data)
}

// Reading and writing Money's tables ---------------------------------------------------------
//
// Every action below runs on the server, as the person signed in on the phone. It checks the
// input's shape with zod (the browser can send anything), builds the use cases on Supabase
// repositories for this one request, and runs one use case. The use case still checks the
// rules (a real day, a positive amount), and RLS still checks who may see and change each row.

const withMoney = async <T>(
  run: (app: MoneyContainer) => Promise<Result<T, MoneyError>>,
): Promise<Result<T, MoneyError>> => {
  const app = await getSignedInMoney()
  if (!app) return { ok: false, error: 'signed-out' }
  return run(app)
}

/** Checks the input's shape, then runs the use case; a bad shape is just invalid input. */
const parsed = async <S extends z.ZodType, T>(
  schema: S,
  input: unknown,
  run: (app: MoneyContainer, value: z.output<S>) => Promise<Result<T, MoneyError>>,
): Promise<Result<T, MoneyError>> => {
  const result = schema.safeParse(input)
  if (!result.success) return { ok: false, error: 'invalid-input' }
  return withMoney((app) => run(app, result.data))
}

const id = z.string().min(1).max(100)
const text = z.string().max(1_000)
const note = text.nullable()
const amount = z.number().finite()
/** The forms make these ids, and the tables only take uuids. */
const newRowId = z.uuid()

const transactionDraftSchema = z.object({
  id: id.nullable(),
  spentOn: text,
  description: text,
  amountCents: amount,
  kind: z.enum(TRANSACTION_KINDS),
  categoryId: id.nullable(),
  note,
}) satisfies z.ZodType<TransactionDraft>

const categoriseSchema = z.object({
  transactionId: id,
  categoryId: id,
  remember: z.boolean(),
}) satisfies z.ZodType<CategoriseInput>

const splitSchema = z.object({ personId: id, percent: z.number().min(0).max(100) })

const categoryDraftSchema = z.object({
  id: id.nullable(),
  scope: z.enum(['mine', 'us']),
  name: text,
  icon: text.nullable(),
  parentId: id.nullable(),
  monthlyBudgetCents: amount.nullable(),
  split: splitSchema.nullable(),
}) satisfies z.ZodType<CategoryDraft>

const splitPresetDraftSchema = z.object({
  id: id.nullable(),
  ...splitSchema.shape,
}) satisfies z.ZodType<SplitPresetDraft>

const settleUpSchema = z.object({
  id: newRowId,
  amountCents: amount,
  settledOn: text,
  note,
  balanceCents: amount,
  settles: z.array(id).max(5_000),
}) satisfies z.ZodType<SettleUpInput>

const potDraftSchema = z.object({
  id: id.nullable(),
  name: text,
  targetCents: amount,
  targetOn: text.nullable(),
}) satisfies z.ZodType<PotDraft>

const potMoveSchema = z.object({
  potId: id,
  amountCents: amount,
  addedOn: text,
  note,
}) satisfies z.ZodType<PotMoveInput>

const typedFriendsSchema = z.array(z.object({ id: newRowId, name: text })).max(MAX_FRIENDS_ON_BILL)

const friendDraftSchema = z.object({
  id: newRowId,
  isNew: z.boolean(),
  name: text,
  paynowName: text.nullable(),
}) satisfies z.ZodType<FriendDraft>

const removeFriendSchema = z.object({ friendId: id, isRemoved: z.boolean() })

const friendGroupDraftSchema = z.object({
  id: newRowId,
  isNew: z.boolean(),
  name: text,
  icon: text,
  friendIds: z.array(id).max(MAX_FRIENDS_ON_BILL),
  newFriends: typedFriendsSchema,
}) satisfies z.ZodType<FriendGroupDraft>

const friendDirection = z.enum(['to-member', 'to-friend'])
const friendPayer = z.object({ kind: z.enum(['member', 'friend']), id })

/** The bill as the form was opened on, only to compare with what is saved. */
const friendBillSchema = z.object({
  id,
  payer: friendPayer,
  spentOn: text,
  description: text,
  note,
  amountCents: amount.nullable(),
  present: z.array(id).max(MAX_FRIENDS_ON_BILL).nullable(),
  shares: z
    .array(
      z.object({
        id,
        friendId: id,
        memberId: id,
        direction: friendDirection,
        owesCents: amount,
        settledBy: id.nullable(),
        position: amount,
      }),
    )
    .max(MAX_FRIENDS_ON_BILL),
  scanId: id.nullable(),
  createdBy: id,
  createdAt: z.date(),
}) satisfies z.ZodType<FriendBill>

const friendBillDraftSchema = z.object({
  id: newRowId,
  isNew: z.boolean(),
  spentOn: text,
  description: text,
  note,
  amountCents: amount,
  present: z.array(id).max(MAX_FRIENDS_ON_BILL),
  payer: friendPayer,
  exact: z.record(z.string(), amount).nullable(),
  newFriends: typedFriendsSchema,
  seen: friendBillSchema.nullable(),
}) satisfies z.ZodType<FriendBillDraft>

const friendPaymentSchema = z.object({
  id: newRowId,
  friendId: id,
  memberId: id,
  amountCents: amount,
  paidOn: text,
  balanceCents: amount,
  settles: z.array(id).max(1000),
}) satisfies z.ZodType<FriendPaymentInput>

const scanItemShape = { name: text, amountCents: amount, had: z.array(id).max(MAX_FRIENDS_ON_BILL) }
const scanShape = {
  spentOn: text,
  description: text,
  payer: friendPayer,
  servicePercent: amount,
  gstPercent: amount,
  present: z.array(id).max(MAX_FRIENDS_ON_BILL),
}

/** The receipt as the screen was opened on, only to compare with what is saved. */
const scanSchema = z.object({
  id,
  ...scanShape,
  items: z
    .array(z.object({ id, ...scanItemShape, position: amount }) satisfies z.ZodType<ScanItem>)
    .max(MAX_SCAN_ITEMS),
  createdBy: id,
  createdAt: z.date(),
}) satisfies z.ZodType<Scan>

const scanDraftSchema = z.object({
  id: newRowId,
  isNew: z.boolean(),
  ...scanShape,
  items: z.array(z.object({ id: newRowId, ...scanItemShape })).max(MAX_SCAN_ITEMS),
  newFriends: typedFriendsSchema,
  seen: scanSchema.nullable(),
}) satisfies z.ZodType<ScanDraft>

/** A statement is read in the browser's upload; server actions take about 1 MB. */
const statementSchema = z.string().max(1_000_000)

const overviewSchema = z.object({
  month: z.string().regex(/^\d{4}-\d{2}$/),
  today: z.string().max(19),
})

/**
 * Everything the screens show for a month. A failure throws rather than returning a Result,
 * because there is nothing to show without it: the screen offers to try again.
 */
export const getMoneyOverviewAction = async (input: {
  month: string
  today: string
}): Promise<MoneyOverview> => {
  const shape = overviewSchema.safeParse(input)
  const today = shape.success ? fromLocalDateTime(shape.data.today) : null
  if (!shape.success || !today) throw new Error('money: the month or date to show is not valid')
  const app = await getSignedInMoney()
  if (!app) throw new Error('money: sign in again to see Money')
  return app.getOverview({ month: shape.data.month, today })
}

export const addStarterCategoriesAction = async () => withMoney((app) => app.addStarterCategories())

export const saveTransactionAction = async (draft: TransactionDraft) =>
  parsed(transactionDraftSchema, draft, (app, value) => app.saveTransaction(value))

export const categoriseTransactionAction = async (input: CategoriseInput) =>
  parsed(categoriseSchema, input, (app, value) => app.categoriseTransaction(value))

export const deleteTransactionAction = async (transactionId: string) =>
  parsed(id, transactionId, (app, value) => app.deleteTransaction(value))

export const importStatementAction = async (csv: string) =>
  parsed(statementSchema, csv, (app, value) => app.importStatement(value))

export const saveCategoryAction = async (draft: CategoryDraft) =>
  parsed(categoryDraftSchema, draft, (app, value) => app.saveCategory(value))

export const deleteCategoryAction = async (categoryId: string) =>
  parsed(id, categoryId, (app, value) => app.deleteCategory(value))

const sentExpenseSchema = z.object({
  draft: sharedExpenseDraftSchema.extend({ id: newRowId }),
  sentBy: id.optional(),
  seen: z.array(billVersionSchema).max(MAX_BILL_VERSIONS).optional(),
})

/**
 * `sentBy` is who typed the bill, which may not be who is signed in on that phone by now. `seen`
 * tells what the other person changed since.
 */
export const saveSharedExpenseAction = async (
  draft: SharedExpenseDraft,
  sentBy?: string,
  seen?: readonly BillVersion[],
) =>
  parsed(sentExpenseSchema, { draft, sentBy, seen }, (app, value) =>
    app.saveSharedExpense(value.draft, value.sentBy, value.seen),
  )

export const getScanAction = async (scanId: string) =>
  parsed(id, scanId, (app, value) => app.getScan(value))

export const deleteScanAction = async (scanId: string) =>
  parsed(id, scanId, (app, value) => app.deleteScan(value))

export const saveScanAction = async (draft: ScanDraft) =>
  parsed(scanDraftSchema, draft, (app, value) => app.saveScan(value))

export const deleteSharedExpenseAction = async (expenseId: string) =>
  parsed(id, expenseId, (app, value) => app.deleteSharedExpense(value))

export const settleUpAction = async (input: SettleUpInput) =>
  parsed(settleUpSchema, input, (app, value) => app.settleUp(value))

export const savePotAction = async (draft: PotDraft) =>
  parsed(potDraftSchema, draft, (app, value) => app.savePot(value))

export const addToPotAction = async (input: PotMoveInput) =>
  parsed(potMoveSchema, input, (app, value) => app.addToPot(value))

export const undoSettlementAction = async (settlementId: string) =>
  parsed(id, settlementId, (app, value) => app.undoSettlement(value))

export const deletePotAction = async (potId: string) =>
  parsed(id, potId, (app, value) => app.deletePot(value))

export const deletePotContributionAction = async (contributionId: string) =>
  parsed(id, contributionId, (app, value) => app.deletePotContribution(value))

export const saveFriendBillAction = async (draft: FriendBillDraft) =>
  parsed(friendBillDraftSchema, draft, (app, value) => app.saveFriendBill(value))

export const recordFriendPaymentAction = async (input: FriendPaymentInput) =>
  parsed(friendPaymentSchema, input, (app, value) => app.recordFriendPayment(value))

export const undoFriendPaymentAction = async (paymentId: string) =>
  parsed(id, paymentId, (app, value) => app.undoFriendPayment(value))

export const saveFriendAction = async (draft: FriendDraft) =>
  parsed(friendDraftSchema, draft, (app, value) => app.saveFriend(value))

export const setFriendRemovedAction = async (friendId: string, isRemoved: boolean) =>
  parsed(removeFriendSchema, { friendId, isRemoved }, (app, value) =>
    app.setFriendRemoved(value.friendId, value.isRemoved),
  )

export const saveFriendGroupAction = async (draft: FriendGroupDraft) =>
  parsed(friendGroupDraftSchema, draft, (app, value) => app.saveFriendGroup(value))

export const deleteFriendGroupAction = async (groupId: string) =>
  parsed(id, groupId, (app, value) => app.deleteFriendGroup(value))

export const deleteFriendBillAction = async (billId: string) =>
  parsed(id, billId, (app, value) => app.deleteFriendBill(value))

export const saveSplitPresetAction = async (draft: SplitPresetDraft) =>
  parsed(splitPresetDraftSchema, draft, (app, value) => app.saveSplitPreset(value))

export const deleteSplitPresetAction = async (presetId: string) =>
  parsed(id, presetId, (app, value) => app.deleteSplitPreset(value))
