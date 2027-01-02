import { centsToInput, toCents } from './money-amount.entity'
import type { MoneyCategory } from './money-category.entity'
import {
  otherOwesFor,
  shareOf,
  splitModeOf,
  type SharedExpense,
} from './money-shared-expense.entity'
import { nearestStop } from './money-split-preset.entity'
import {
  EVEN_PERCENT,
  otherPercentOf,
  percentFor,
  restOf,
  type PersonSplit,
} from './money-split.entity'
import type { SplitMode } from './money.constants'

/** What one of you covers, typed exactly; the other side is the rest of the bill. */
export type ExactSplit = {
  kind: 'exact'
  typed: 'mine' | 'theirs'
  value: string
  /** What the bill came to when it was typed, when a new total is to keep the proportion. */
  ofCents?: number
}

/** How the bill in the form is split: my percentage on the slider, or an amount typed for one of us. */
export type SplitDraft = { kind: 'percent'; mine: number } | ExactSplit

/** The bill a split is for, seen by the person typing it. */
export type BillSides = { paidBy: string; meId: string }

/** What the form saves for a split, or what is wrong with it. */
export type SplitReading =
  | {
      ok: true
      mode: SplitMode
      percentSplit: PersonSplit | null
      customCents: number
      /** What the person who didn't pay owes. */
      owedCents: number
      /** My own part of the bill. */
      mineCents: number
    }
  | { ok: false; message: string }

/** The side that owes: that amount is what a saved bill keeps, so it is the one typed. */
const owingSide = ({ paidBy, meId }: BillSides) => (paidBy === meId ? 'theirs' : 'mine')

/** The split a new bill in this category starts from. */
export const startingSplit = (category: MoneyCategory | null, meId: string): SplitDraft => ({
  kind: 'percent',
  mine: percentFor(category?.split ?? null, meId),
})

/** A saved bill's split as the form shows it again: my side of it, whoever paid. */
export const savedSplit = (expense: SharedExpense, meId: string): SplitDraft => {
  const mode = splitModeOf(expense)
  if (mode === 'percent' && expense.otherOwesPercent !== null) {
    const other = expense.otherOwesPercent
    return { kind: 'percent', mine: expense.paidBy === meId ? restOf(other) : other }
  }
  if (mode === 'half') return { kind: 'percent', mine: EVEN_PERCENT }
  if (mode === 'custom') {
    const typed = owingSide({ paidBy: expense.paidBy, meId })
    const value = centsToInput(expense.otherOwesCents)
    return {
      kind: 'exact',
      typed,
      value,
      ...(expense.overseas && { ofCents: expense.amountCents }),
    }
  }
  return { kind: 'percent', mine: shareOf(expense, meId) === 0 ? 0 : 100 }
}

/**
 * An exact split of an overseas bill once its SGD amount is another one: each side keeps its part
 * of the whole. Any other split stays as it is.
 */
export const inProportion = (split: SplitDraft, amountCents: number | null): SplitDraft => {
  if (split.kind !== 'exact' || !split.ofCents || amountCents === null) return split
  const typedCents = toCents(split.value)
  if (typedCents === null || split.ofCents === amountCents) return split
  const { typed, ofCents } = split
  return {
    kind: 'exact',
    typed,
    value: centsToInput(Math.round((typedCents * amountCents) / ofCents)),
  }
}

/** Both sides of an exact split. The typed one stays as typed when the bill's amount changes. */
export const exactPair = ({ typed, value }: ExactSplit, amountCents: number | null) => {
  const typedCents = toCents(value)
  const isShare =
    typedCents !== null && amountCents !== null && typedCents >= 0 && typedCents <= amountCents
  const restCents = isShare ? amountCents - typedCents : null
  return typed === 'mine'
    ? { mineCents: typedCents, theirsCents: restCents }
    : { mineCents: restCents, theirsCents: typedCents }
}

/** Checks a split against the bill, and works out what the person who didn't pay owes. */
export const readSplit = (
  draft: SplitDraft,
  { amountCents, ...sides }: BillSides & { amountCents: number },
): SplitReading => {
  const { paidBy, meId } = sides
  const reading = (
    mode: SplitMode,
    percentSplit: PersonSplit | null,
    customCents: number,
  ): SplitReading => {
    const otherPercent = percentSplit ? otherPercentOf(percentSplit, paidBy) : undefined
    const owedCents = otherOwesFor(amountCents, mode, { customCents, otherPercent })
    const mineCents = paidBy === meId ? amountCents - owedCents : owedCents
    return { ok: true, mode, percentSplit, customCents, owedCents, mineCents }
  }
  if (draft.kind === 'percent')
    return reading('percent', { personId: meId, percent: draft.mine }, 0)
  const { mineCents, theirsCents } = exactPair(draft, amountCents)
  if (mineCents === null || theirsCents === null) {
    return { ok: false, message: 'Each share has to be between $0 and the total.' }
  }
  return reading('custom', null, owingSide(sides) === 'mine' ? mineCents : theirsCents)
}

/** The two rows, starting from what the slider says. */
export const exactFrom = (
  draft: SplitDraft,
  { amountCents, ...sides }: BillSides & { amountCents: number | null },
): ExactSplit => {
  const split = amountCents === null ? null : readSplit(draft, { amountCents, ...sides })
  return {
    kind: 'exact',
    typed: owingSide(sides),
    value: split?.ok ? centsToInput(split.owedCents) : '',
  }
}

/** Back on the slider, at the stop nearest to the exact amounts. */
export const sliderFrom = (
  draft: ExactSplit,
  amountCents: number | null,
  stops: readonly number[],
): SplitDraft => {
  const { mineCents, theirsCents } = exactPair(draft, amountCents)
  const isReadable = amountCents !== null && mineCents !== null && theirsCents !== null
  const percent = isReadable && amountCents > 0 ? (mineCents / amountCents) * 100 : EVEN_PERCENT
  return { kind: 'percent', mine: nearestStop(percent, stops) }
}

/** What each side of the split is called, which says who then owes whom. */
export const sideNames = (otherName: string, isMePaying: boolean) =>
  isMePaying
    ? { mine: 'Your share', theirs: `${otherName} owes you` }
    : { mine: `You owe ${otherName}`, theirs: `${otherName}'s share` }
