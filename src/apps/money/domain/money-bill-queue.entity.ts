import { z } from 'zod'
import { billVersionSchema, versionOfDraft, type BillVersion } from './money-bill-version.entity'
import { monthOfDay } from './money-month.entity'
import {
  expenseFromDraft,
  sharedExpenseDraftSchema,
  type SharedExpenseDraft,
} from './money-shared-expense-draft.entity'
import type { SharedExpense } from './money-shared-expense.entity'
import { byNewest, inMonth } from './money-transaction.entity'
import { KEEP_ITEMS, MAX_BILL_VERSIONS, MONEY_ERRORS } from './money.constants'

const BILL_STATES = ['saving', 'waiting', 'refused', 'saved'] as const

/**
 * Bills may wait here while a new version of the app goes live, and one that no longer fits is
 * lost: give every field added later a default.
 */
const queuedBillSchema = z.object({
  draft: sharedExpenseDraftSchema,
  queuedAt: z.iso.datetime(),
  state: z.enum(BILL_STATES),
  /** What the form was opened on, then each version that was sent, which may have arrived. */
  seen: z.array(billVersionSchema).default([]),
  /** Why it was refused. */
  error: z.enum(MONEY_ERRORS).nullable().default(null),
  /** Thrown away after it was sent: it may be in the database, and is deleted there instead. */
  isRemoved: z.boolean().default(false),
})

/**
 * A shared bill typed on this phone and not read back from the database yet.
 * `waiting`: there was no signal, or nobody is signed in. `refused`: it needs the person.
 * `saved`: the database has it, and the screen still has to read it there.
 */
export type QueuedBill = z.output<typeof queuedBillSchema>

/** Where one person's unsent bills are kept, so nobody else on the phone ever sends them. */
export const BILL_QUEUE_KEY = (userId: string) => `money-bill-queue:${userId}`

/** Reads a kept queue. What can't be read, such as from an older version, is left out. */
export const readBillQueue = (text: string | null): QueuedBill[] => {
  try {
    const kept: unknown = JSON.parse(text ?? '[]')
    if (!Array.isArray(kept)) return []
    return kept.flatMap((each) => {
      const bill = queuedBillSchema.safeParse(each)
      return bill.success ? [bill.data] : []
    })
  } catch {
    return []
  }
}

/** Whether two entries are the same version of the same bill, whatever became of it. */
export const isSameBill = (a: QueuedBill, b: QueuedBill) =>
  a.queuedAt === b.queuedAt &&
  a.isRemoved === b.isRemoved &&
  JSON.stringify(a.draft) === JSON.stringify(b.draft)

/**
 * Adds a bill to be sent. An edit of one still unsent takes its place, and it stays a new bill
 * for as long as the database is not known to have it.
 *
 * @param opened The saved bill the form was opened on.
 */
export const queueBill = (
  queue: readonly QueuedBill[],
  draft: SharedExpenseDraft,
  now: Date,
  opened: BillVersion | null = null,
): QueuedBill[] => {
  const unsent = queue.find((bill) => bill.draft.id === draft.id)
  // After a conflict the person has seen the newest and chosen, so it starts from that.
  const isFresh = !unsent || unsent.error === 'changed-meanwhile'
  const bill: QueuedBill = {
    draft: {
      ...draft,
      isNew: isFresh ? !unsent && draft.isNew : unsent.draft.isNew || draft.isNew,
    },
    queuedAt: now.toISOString(),
    state: 'saving',
    seen: isFresh ? (opened ? [opened] : []) : unsent.seen,
    error: null,
    isRemoved: false,
  }
  return unsent ? queue.map((each) => (each === unsent ? bill : each)) : [...queue, bill]
}

/** Writes down what is about to be sent, since the answer may never come. */
export const markSent = (bill: QueuedBill): QueuedBill => {
  const [last, version] = [bill.seen.at(-1), versionOfDraft(bill.draft, bill.seen.at(-1) ?? null)]
  if (JSON.stringify(last) === JSON.stringify(version)) return bill
  const [first, ...rest] = [...bill.seen, version]
  return { ...bill, seen: first ? [first, ...rest.slice(1 - MAX_BILL_VERSIONS)] : [] }
}

/** The month whose list shows a bill: an itemised one stays in its old month until it is saved. */
const monthShowing = ({ draft, seen }: QueuedBill) =>
  monthOfDay((draft.splitMode === KEEP_ITEMS ? seen[0] : draft)?.spentOn ?? draft.spentOn)

/** Refused bills that the month on screen does not show, so they are not forgotten. */
export const refusedElsewhere = (queue: readonly QueuedBill[], month: string) =>
  queue
    .filter((bill) => bill.state === 'refused' && !bill.isRemoved && monthShowing(bill) !== month)
    .map((bill) => ({
      id: bill.draft.id,
      description: bill.draft.description,
      month: monthShowing(bill),
    }))

/** The month's bills as they will be once the queue is sent, newest first, each once. */
export const withQueued = (
  expenses: readonly SharedExpense[],
  queue: readonly QueuedBill[],
  at: { month: string; meId: string },
): { expense: SharedExpense; state: QueuedBill['state'] | null }[] => {
  const states = new Map<string, QueuedBill['state']>()
  const rows = new Map(expenses.map((expense) => [expense.id, expense]))
  for (const { draft, queuedAt, state, isRemoved } of queue) {
    if (isRemoved) {
      rows.delete(draft.id)
      continue
    }
    const existing = rows.get(draft.id) ?? null
    const isMoving = inMonth([draft], at.month).length === 0
    // Only its own month has the items to draw it with, so it waits there to be saved.
    if (existing && isMoving && draft.splitMode === KEEP_ITEMS && state !== 'saved') {
      states.set(draft.id, state)
      continue
    }
    rows.delete(draft.id)
    const now = new Date(queuedAt)
    const expense = isMoving ? null : expenseFromDraft(draft, { meId: at.meId, now, existing })
    if (!expense) continue
    rows.set(expense.id, expense)
    states.set(expense.id, state)
  }
  return byNewest([...rows.values()]).map((expense) => ({
    expense,
    state: states.get(expense.id) ?? null,
  }))
}
