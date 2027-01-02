import { describe, expect, it } from 'vitest'
import { mergeBill, versionOf, versionOfDraft, type BillVersion } from './money-bill-version.entity'
import type { SharedExpenseDraft } from './money-shared-expense-draft.entity'
import type { SharedExpense } from './money-shared-expense.entity'

const now = new Date('2026-12-10T08:00:00.000Z')

/** $100 that Robin (`me`) paid, half each. */
const typed: SharedExpenseDraft = {
  id: 'b1',
  isNew: false,
  spentOn: '2026-12-10',
  description: 'Supper',
  amountCents: 10_000,
  overseas: null,
  categoryId: null,
  paidBy: 'me',
  splitMode: 'percent',
  customCents: 0,
  percentSplit: { personId: 'me', percent: 50 },
  note: null,
}
const stored: SharedExpense = {
  id: 'b1',
  spentOn: '2026-12-10',
  description: 'Supper',
  amountCents: 10_000,
  categoryId: null,
  paidBy: 'me',
  otherOwesCents: 5000,
  otherOwesPercent: 50,
  servicePercent: null,
  gstPercent: null,
  items: [],
  note: null,
  overseas: null,
  sortedBy: null,
  isToSort: false,
  settledBy: null,
  scanId: null,
  createdBy: 'me',
  createdAt: now,
}
const items = [
  { id: 'i1', name: 'Rice', amountCents: 10_000, forWhom: 'both' as const, position: 0 },
]

const merge = (draft: SharedExpenseDraft, existing: SharedExpense, seen: BillVersion[]) =>
  mergeBill(draft, { existing, seen, meId: 'me', now })
const opened = versionOf(stored)

describe('versionOf', () => {
  it('holds what a person can change about a bill', () => {
    expect(opened).toEqual({
      spentOn: '2026-12-10',
      description: 'Supper',
      note: null,
      categoryId: null,
      paidBy: 'me',
      amountCents: 10_000,
      overseas: null,
      otherOwesCents: 5000,
      isItemised: false,
    })
  })
})

describe('versionOfDraft', () => {
  it('is the version the bill has once the draft is saved', () => {
    expect(versionOfDraft(typed, null)).toEqual(opened)
    expect(versionOfDraft({ ...typed, description: '  Supper ' }, null)).toEqual(opened)
  })

  it('takes the amounts of an itemised bill from the version before it', () => {
    const before = { ...opened, isItemised: true, otherOwesCents: 4000 }
    const draft = { ...typed, splitMode: 'items' as const, amountCents: 1, note: 'Late' }
    expect(versionOfDraft(draft, before)).toEqual({ ...before, note: 'Late' })
  })
})

describe('mergeBill', () => {
  it('takes what was typed when nobody else changed the bill', () => {
    const draft = { ...typed, amountCents: 20_000, note: 'With drinks' }
    expect(merge(draft, stored, [opened])).toMatchObject({
      amountCents: 20_000,
      otherOwesCents: 10_000,
      note: 'With drinks',
    })
  })

  it('a new bill sent again leaves what the other person made of it', () => {
    const theirs = { ...stored, otherOwesCents: 3500, otherOwesPercent: 35, categoryId: 'food' }
    const draft = { ...typed, isNew: true }
    expect(merge(draft, theirs, [versionOfDraft(draft, null)])).toEqual(theirs)
    expect(merge(draft, theirs, [])).toEqual(theirs)
  })

  it('keeps both changes when they are about different things', () => {
    const theirs = { ...stored, amountCents: 20_000, otherOwesCents: 10_000 }
    expect(merge({ ...typed, note: 'Mine' }, theirs, [opened])).toEqual({ ...theirs, note: 'Mine' })
  })

  it('a blank category in the form never clears one that was filled in since', () => {
    const sorted = { ...stored, categoryId: 'food' }
    expect(merge({ ...typed, note: 'Mine' }, sorted, [opened])?.categoryId).toBe('food')
  })

  it('takes what a person picked over what the sorting filled in since', () => {
    const sorted = { ...stored, categoryId: 'food', sortedBy: 'auto' as const }
    expect(merge({ ...typed, categoryId: 'fun' }, sorted, [opened])).toMatchObject({
      categoryId: 'fun',
      sortedBy: 'person',
    })
    // Sent again after the answer got lost, it knows of its own earlier try too.
    const picked = { ...typed, categoryId: 'fun' }
    expect(merge(picked, sorted, [opened, versionOfDraft(picked, null)])?.categoryId).toBe('fun')
    // What the other person picked since is a conflict still.
    expect(
      merge({ ...typed, categoryId: 'fun' }, { ...sorted, sortedBy: 'person' }, [opened]),
    ).toBe(null)
  })

  it('clears a category the person did see', () => {
    const sorted = { ...stored, categoryId: 'food' }
    expect(merge(typed, sorted, [versionOf(sorted)])?.categoryId).toBeNull()
  })

  it.each([
    ['the amount', { amountCents: 30_000 }, { amountCents: 20_000, otherOwesCents: 10_000 }],
    ['the split', { percentSplit: { personId: 'me', percent: 65 } }, { otherOwesCents: 0 }],
    ['the name', { description: 'Dinner' }, { description: 'Late supper' }],
  ])('refuses when both changed %s', (_, mine, theirs) => {
    expect(merge({ ...typed, ...mine }, { ...stored, ...theirs }, [opened])).toBeNull()
  })

  it('refuses when one typed the card amount and the other another price overseas', () => {
    const yen = { currency: 'JPY', amount: 3200, rate: 125, isEstimate: true } as const
    const abroad = { ...stored, amountCents: 2560, otherOwesCents: 1280, overseas: yen }
    const card = { ...yen, isEstimate: false }
    const draft = { ...typed, amountCents: 2612, overseas: card }
    expect(merge(draft, abroad, [versionOf(abroad)])).toMatchObject({
      amountCents: 2612,
      otherOwesCents: 1306,
      overseas: card,
    })
    const theirs = { ...abroad, amountCents: 2640, overseas: { ...yen, amount: 3300 } }
    expect(merge(draft, theirs, [versionOf(abroad)])).toBeNull()
    // The same SGD amount is still another thing once the card has charged it.
    const sure = { ...typed, amountCents: 2560, overseas: card, note: 'Checked' }
    expect(merge(sure, abroad, [versionOf(abroad)])?.overseas?.isEstimate).toBe(false)
  })

  it('never mixes an amount from one person with a split from the other', () => {
    const draft = { ...typed, percentSplit: { personId: 'me', percent: 65 } }
    expect(merge(draft, { ...stored, amountCents: 20_000, otherOwesCents: 10_000 }, [opened])).toBe(
      null,
    )
  })

  it('is fine with both making the same change', () => {
    const theirs = { ...stored, description: 'Dinner' }
    expect(merge({ ...typed, description: 'Dinner' }, theirs, [opened])).toEqual(theirs)
  })

  it('goes on from an earlier try of its own that had landed', () => {
    const first = { ...typed, amountCents: 20_000 }
    const landed = { ...stored, amountCents: 20_000, otherOwesCents: 10_000 }
    const seen = [opened, versionOfDraft(first, null)]
    expect(merge({ ...typed, amountCents: 30_000 }, landed, seen)?.amountCents).toBe(30_000)
    // Put back to what it was first: that is a change from what landed.
    expect(merge(typed, landed, seen)?.amountCents).toBe(10_000)
  })

  it('refuses rather than guesses whether its own try landed before the other change', () => {
    const mine = { ...typed, amountCents: 20_000 }
    const theirs = { ...stored, amountCents: 30_000, otherOwesCents: 15_000 }
    expect(merge(mine, theirs, [opened, versionOfDraft(mine, null)])).toBeNull()
    expect(merge(typed, theirs, [opened, versionOfDraft(mine, null)])).toBeNull()
  })

  it('an edit from before versions were kept just applies', () => {
    expect(merge({ ...typed, amountCents: 20_000 }, stored, [])?.amountCents).toBe(20_000)
  })

  describe('a bill that keeps its items', () => {
    const itemised = { ...stored, items, otherOwesPercent: null }
    const keep = { ...typed, splitMode: 'items' as const, note: 'Mine' }

    it('keeps the items there are now', () => {
      const theirs = { ...itemised, amountCents: 20_000, otherOwesCents: 10_000 }
      expect(merge(keep, theirs, [versionOf(itemised)])).toEqual({ ...theirs, note: 'Mine' })
    })

    it('takes a new payer, and refuses when its split was replaced meanwhile', () => {
      const other = { ...keep, paidBy: 'partner' }
      expect(merge(other, itemised, [versionOf(itemised)])?.paidBy).toBe('partner')
      expect(merge(other, stored, [versionOf(itemised)])).toBeNull()
    })

    it('leaves a split that replaced the items when only the note was typed', () => {
      expect(merge(keep, stored, [versionOf(itemised)])).toEqual({ ...stored, note: 'Mine' })
    })
  })

  it('only takes the category and note of your part of a receipt with friends', () => {
    const part = { ...stored, scanId: 'scan', settledBy: 'paid' }
    const edit = {
      ...typed,
      splitMode: 'items' as const,
      description: 'Another name',
      spentOn: '2026-11-01',
      paidBy: 'partner',
      amountCents: 1,
      note: 'Birthday',
      categoryId: 'food',
    }
    expect(merge(edit, part, [versionOf(part)])).toEqual({
      ...part,
      sortedBy: 'person',
      note: 'Birthday',
      categoryId: 'food',
    })
    expect(merge({ ...edit, splitMode: 'half' }, part, [versionOf(part)])).toBeNull()
  })
})
