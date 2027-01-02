import { forWhomIfOtherPaid, splitReceipt } from './money-receipt.entity'
import { otherOwesFor, type SharedExpense } from './money-shared-expense.entity'
import { otherPercentOf, type PersonSplit } from './money-split.entity'
import { KEEP_ITEMS, type SplitMode } from './money.constants'

/**
 * A shared bill typed in one go. The form makes the id, so a bill sent again after the connection
 * dropped lands on the same row instead of being added twice.
 */
export type SharedExpenseDraft = {
  id: string
  /** False when editing: the bill has to be there still. */
  isNew: boolean
  spentOn: string
  description: string
  amountCents: number
  categoryId: string | null
  paidBy: string
  /**
   * `items` edits an itemised bill and keeps its items, service, GST and total, so `amountCents`
   * and `customCents` are not read. Any other mode replaces the items with a plain split.
   */
  splitMode: SplitMode | typeof KEEP_ITEMS
  /** What the other person owes, when `splitMode` is `custom`. */
  customCents: number
  /** Who covers how much, when `splitMode` is `percent`. */
  percentSplit: PersonSplit | null
  note: string | null
}

type Split = Pick<
  SharedExpense,
  'amountCents' | 'otherOwesCents' | 'otherOwesPercent' | 'servicePercent' | 'gstPercent' | 'items'
>

/** The bill's own items under its new payer. Each person still had what they had. */
const itemisedSplit = (existing: SharedExpense, paidBy: string): Split => {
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
  if (draft.splitMode !== KEEP_ITEMS) return plainSplit(draft, draft.splitMode)
  return existing && existing.items.length > 0 ? itemisedSplit(existing, draft.paidBy) : null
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
  return {
    id: draft.id,
    createdBy: existing?.createdBy ?? meId,
    createdAt: existing?.createdAt ?? now,
    spentOn: draft.spentOn,
    description: draft.description,
    categoryId: draft.categoryId,
    paidBy: draft.paidBy,
    note: draft.note,
    amountCents: split.amountCents,
    otherOwesCents: split.otherOwesCents,
    otherOwesPercent: split.otherOwesPercent,
    servicePercent: split.servicePercent,
    gstPercent: split.gstPercent,
    items: split.items,
  }
}
