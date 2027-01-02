import { z } from 'zod'
import {
  expenseFromDraft,
  sharedExpenseDraftSchema,
  type SharedExpenseDraft,
} from './money-shared-expense-draft.entity'
import type { SharedExpense } from './money-shared-expense.entity'
import { byNewest, inMonth } from './money-transaction.entity'
import { KEEP_ITEMS } from './money.constants'

const BILL_STATES = ['saving', 'waiting', 'refused', 'saved'] as const

const queuedBillSchema = z.object({
  draft: sharedExpenseDraftSchema,
  queuedAt: z.iso.datetime(),
  state: z.enum(BILL_STATES),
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
  a.queuedAt === b.queuedAt && JSON.stringify(a.draft) === JSON.stringify(b.draft)

/**
 * Adds a bill to be sent. An edit of one still unsent takes its place, and it stays a new bill:
 * the database has not seen it yet.
 */
export const queueBill = (
  queue: readonly QueuedBill[],
  draft: SharedExpenseDraft,
  now: Date,
): QueuedBill[] => {
  const unsent = queue.find((bill) => bill.draft.id === draft.id)
  const bill: QueuedBill = {
    draft: { ...draft, isNew: draft.isNew || (unsent?.draft.isNew ?? false) },
    queuedAt: now.toISOString(),
    state: 'saving',
  }
  return unsent ? queue.map((each) => (each === unsent ? bill : each)) : [...queue, bill]
}

/** The month's bills as they will be once the queue is sent, newest first, each once. */
export const withQueued = (
  expenses: readonly SharedExpense[],
  queue: readonly QueuedBill[],
  at: { month: string; meId: string },
): { expense: SharedExpense; state: QueuedBill['state'] | null }[] => {
  const states = new Map<string, QueuedBill['state']>()
  const rows = new Map(expenses.map((expense) => [expense.id, expense]))
  for (const { draft, queuedAt, state } of queue) {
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
