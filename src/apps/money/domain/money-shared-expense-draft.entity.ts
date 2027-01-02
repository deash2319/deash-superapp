import { z } from 'zod'
import { overseasAmountSchema } from './money-currency.entity'
import { forWhomIfOtherPaid, splitReceipt } from './money-receipt.entity'
import {
  filedByPerson,
  isByItem,
  otherOwesFor,
  type SharedExpense,
} from './money-shared-expense.entity'
import { otherPercentOf } from './money-split.entity'
import { KEEP_ITEMS, SPLIT_MODES, type SplitMode } from './money.constants'

const text = z.string().max(1_000)
const id = z.string().min(1).max(100)

/** Checks the shape only; the use case checks the rules. */
export const sharedExpenseDraftSchema = z.object({
  id,
  /** False when editing: the bill has to be there still. */
  isNew: z.boolean(),
  spentOn: text,
  description: text,
  amountCents: z.number().finite(),
  /** What was paid in another currency. Bills that waited on a phone from before this have none. */
  overseas: overseasAmountSchema.nullable().default(null),
  categoryId: id.nullable(),
  paidBy: id,
  /**
   * `items` edits an itemised bill and keeps its items, service, GST and total, so `amountCents`
   * and `customCents` are not read. Any other mode replaces the items with a plain split.
   */
  splitMode: z.enum([...SPLIT_MODES, KEEP_ITEMS]),
  /** What the other person owes, when `splitMode` is `custom`. */
  customCents: z.number().finite(),
  /** Who covers how much, when `splitMode` is `percent`. */
  percentSplit: z.object({ personId: id, percent: z.number().min(0).max(100) }).nullable(),
  note: text.nullable(),
})

/**
 * A shared bill typed in one go. The form makes the id, so a bill sent again after the connection
 * dropped lands on the same row instead of being added twice.
 */
export type SharedExpenseDraft = z.output<typeof sharedExpenseDraftSchema>

type Split = Pick<
  SharedExpense,
  | 'amountCents'
  | 'overseas'
  | 'otherOwesCents'
  | 'otherOwesPercent'
  | 'servicePercent'
  | 'gstPercent'
  | 'items'
>

/** The bill's own items under its new payer. Each person still had what they had. */
export const itemisedSplit = (existing: SharedExpense, paidBy: string): Split => {
  if (existing.paidBy === paidBy) return existing
  const items = existing.items.map((item) => ({
    ...item,
    forWhom: forWhomIfOtherPaid(item.forWhom),
  }))
  const split = splitReceipt(items, {
    servicePercent: existing.servicePercent ?? 0,
    gstPercent: existing.gstPercent ?? 0,
  })
  return { ...existing, otherOwesCents: split.otherOwesCents, items }
}

const plainSplit = (draft: SharedExpenseDraft, mode: SplitMode): Split => {
  const { amountCents, customCents, percentSplit, paidBy } = draft
  const otherPercent =
    mode === 'percent' && percentSplit ? otherPercentOf(percentSplit, paidBy) : null
  return {
    amountCents,
    overseas: draft.overseas,
    otherOwesCents: otherOwesFor(amountCents, mode, {
      customCents,
      otherPercent: otherPercent ?? undefined,
    }),
    otherOwesPercent: otherPercent,
    servicePercent: null,
    gstPercent: null,
    items: [],
  }
}

/** How a typed bill splits. Null when it should keep its items and has none. */
export const splitOfDraft = (
  draft: SharedExpenseDraft,
  existing: SharedExpense | null,
): Split | null => {
  // The two of you's part of a receipt with friends only changes with the receipt.
  if (existing?.scanId) return draft.splitMode === KEEP_ITEMS ? existing : null
  if (draft.splitMode !== KEEP_ITEMS) return plainSplit(draft, draft.splitMode)
  return existing && isByItem(existing) ? itemisedSplit(existing, draft.paidBy) : null
}

/**
 * The bill a draft becomes. The phone draws it with this before it is sent, and the server saves
 * what this gives there, from its own copy of the bill; it never takes cents worked out on a phone.
 */
export const expenseFromDraft = (
  draft: SharedExpenseDraft,
  { meId, now, existing }: { meId: string; now: Date; existing: SharedExpense | null },
): SharedExpense | null => {
  const split = splitOfDraft(draft, existing)
  if (!split) return null
  // These say the same on both parts of a receipt with friends, so they change there.
  const fixed = existing?.scanId ? existing : draft
  return {
    id: draft.id,
    createdBy: existing?.createdBy ?? meId,
    createdAt: existing?.createdAt ?? now,
    spentOn: fixed.spentOn,
    description: fixed.description,
    ...filedByPerson(draft.categoryId, existing),
    paidBy: fixed.paidBy,
    note: draft.note,
    settledBy: existing?.settledBy ?? null,
    scanId: existing?.scanId ?? null,
    amountCents: split.amountCents,
    overseas: split.overseas,
    otherOwesCents: split.otherOwesCents,
    otherOwesPercent: split.otherOwesPercent,
    servicePercent: split.servicePercent,
    gstPercent: split.gstPercent,
    items: split.items,
  }
}
