import { describe, expect, it } from 'vitest'
import type { MoneyCategory } from './money-category.entity'
import type { SharedExpense } from './money-shared-expense.entity'
import {
  inProportion,
  exactFrom,
  exactPair,
  readSplit,
  savedSplit,
  sideNames,
  sliderFrom,
  startingSplit,
} from './money-split-draft.entity'

const mePaid = { paidBy: 'me', meId: 'me' }
const partnerPaid = { paidBy: 'partner', meId: 'me' }

const bill = (overrides: Partial<SharedExpense>): SharedExpense => ({
  id: 'b1',
  spentOn: '2026-12-10',
  description: 'Lamp',
  amountCents: 10_000,
  categoryId: null,
  paidBy: 'me',
  otherOwesCents: 5000,
  otherOwesPercent: null,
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
  createdAt: new Date(2026, 11, 10),
  ...overrides,
})

describe('startingSplit', () => {
  const home: MoneyCategory = {
    id: 'home',
    ownerId: null,
    name: 'Home',
    icon: null,
    parentId: null,
    monthlyBudgetCents: null,
    position: 0,
    split: { personId: 'partner', percent: 35 },
  }

  it('is half each, or the category’s usual split from my side', () => {
    expect(startingSplit(null, 'me')).toEqual({ kind: 'percent', mine: 50 })
    expect(startingSplit({ ...home, split: null }, 'me')).toEqual({ kind: 'percent', mine: 50 })
    expect(startingSplit(home, 'me')).toEqual({ kind: 'percent', mine: 65 })
  })
})

describe('savedSplit', () => {
  it('opens a half split at 50', () => {
    expect(savedSplit(bill({}), 'me')).toEqual({ kind: 'percent', mine: 50 })
  })

  it('opens all-mine and all-theirs at 0 or 100, whoever paid', () => {
    const all = { otherOwesCents: 10_000 }
    const none = { otherOwesCents: 0 }
    expect(savedSplit(bill(all), 'me')).toEqual({ kind: 'percent', mine: 0 })
    expect(savedSplit(bill(none), 'me')).toEqual({ kind: 'percent', mine: 100 })
    expect(savedSplit(bill({ ...all, paidBy: 'partner' }), 'me')).toEqual({
      kind: 'percent',
      mine: 100,
    })
    expect(savedSplit(bill({ ...none, paidBy: 'partner' }), 'me')).toEqual({
      kind: 'percent',
      mine: 0,
    })
  })

  it('opens a percentage at its own place, from my side', () => {
    const thirty = { otherOwesCents: 3000, otherOwesPercent: 30 }
    expect(savedSplit(bill(thirty), 'me')).toEqual({ kind: 'percent', mine: 70 })
    expect(savedSplit(bill({ ...thirty, paidBy: 'partner' }), 'me')).toEqual({
      kind: 'percent',
      mine: 30,
    })
  })

  it('opens anything else as exact amounts, typed on the side that owes', () => {
    const set = { otherOwesCents: 1234 }
    expect(savedSplit(bill(set), 'me')).toEqual({
      kind: 'exact',
      typed: 'theirs',
      value: '12.34',
      ofCents: 10_000,
    })
    expect(savedSplit(bill({ ...set, paidBy: 'partner' }), 'me')).toEqual({
      kind: 'exact',
      typed: 'mine',
      value: '12.34',
      ofCents: 10_000,
    })
  })
})

describe('exactPair', () => {
  it('the typed side stays when the amount changes', () => {
    const draft = { kind: 'exact', typed: 'theirs', value: '45' } as const
    expect(exactPair(draft, 12_000)).toEqual({ mineCents: 7_500, theirsCents: 4_500 })
    expect(exactPair(draft, 10_000)).toEqual({ mineCents: 5_500, theirsCents: 4_500 })
  })

  it('leaves the other side open without an amount, or when the typed side is no share', () => {
    const draft = { kind: 'exact', typed: 'mine', value: '45' } as const
    expect(exactPair(draft, null)).toEqual({ mineCents: 4500, theirsCents: null })
    expect(exactPair(draft, 4000)).toEqual({ mineCents: 4500, theirsCents: null })
    expect(exactPair({ ...draft, value: 'x' }, 4000)).toEqual({
      mineCents: null,
      theirsCents: null,
    })
  })
})

describe('inProportion', () => {
  const split = { kind: 'exact', typed: 'theirs', value: '10.00', ofCents: 2500 } as const

  it('keeps each side’s part when the SGD amount changes', () => {
    expect(inProportion(split, 2600)).toEqual({ kind: 'exact', typed: 'theirs', value: '10.40' })
    expect(inProportion({ ...split, value: '25' }, 2613)).toMatchObject({ value: '26.13' })
  })

  it('leaves everything else as it was typed', () => {
    expect(inProportion(split, 2500)).toBe(split)
    expect(inProportion(split, null)).toBe(split)
    const typing = { ...split, value: '1.2.' }
    expect(inProportion(typing, 2600)).toBe(typing)
    const inSgd = { kind: 'exact', typed: 'mine', value: '10' } as const
    expect(inProportion(inSgd, 2600)).toBe(inSgd)
    const slider = { kind: 'percent', mine: 65 } as const
    expect(inProportion(slider, 2600)).toBe(slider)
  })
})

describe('readSplit', () => {
  it('refuses a share bigger than the bill, below zero, or not an amount', () => {
    const at = { amountCents: 4_000, ...mePaid }
    for (const value of ['45', '-1', 'x', '']) {
      expect(readSplit({ kind: 'exact', typed: 'theirs', value }, at).ok).toBe(false)
    }
  })

  it('the payer keeps the odd cent', () => {
    expect(
      readSplit({ kind: 'percent', mine: 50 }, { amountCents: 1_001, ...mePaid }),
    ).toMatchObject({ owedCents: 500, mineCents: 501 })
    expect(
      readSplit({ kind: 'percent', mine: 50 }, { amountCents: 1_001, ...partnerPaid }),
    ).toMatchObject({ owedCents: 500, mineCents: 500 })
  })

  it('names a person, so the payer changes who owes and not who covers what', () => {
    const draft = { kind: 'percent', mine: 65 } as const
    expect(readSplit(draft, { amountCents: 10_000, ...mePaid })).toEqual({
      ok: true,
      mode: 'percent',
      percentSplit: { personId: 'me', percent: 65 },
      customCents: 0,
      owedCents: 3500,
      mineCents: 6500,
    })
    expect(readSplit(draft, { amountCents: 10_000, ...partnerPaid })).toMatchObject({
      owedCents: 6500,
      mineCents: 6500,
    })
  })

  it('saves exact amounts as what the one who did not pay owes', () => {
    const draft = { kind: 'exact', typed: 'mine', value: '75' } as const
    expect(readSplit(draft, { amountCents: 12_000, ...mePaid })).toMatchObject({
      mode: 'custom',
      percentSplit: null,
      customCents: 4500,
      owedCents: 4500,
      mineCents: 7500,
    })
    expect(readSplit(draft, { amountCents: 12_000, ...partnerPaid })).toMatchObject({
      customCents: 7500,
      mineCents: 7500,
    })
  })
})

describe('going between the slider and exact amounts', () => {
  it('starts the two rows from the slider', () => {
    const slider = { kind: 'percent', mine: 65 } as const
    expect(exactFrom(slider, { amountCents: 12_000, ...mePaid })).toEqual({
      kind: 'exact',
      typed: 'theirs',
      value: '42.00',
    })
    expect(exactFrom(slider, { amountCents: null, ...partnerPaid })).toEqual({
      kind: 'exact',
      typed: 'mine',
      value: '',
    })
  })

  it('goes back to the nearest stop, or half when there is nothing to go by', () => {
    const stops = [0, 35, 50, 65, 100]
    const typed = { kind: 'exact', typed: 'mine', value: '75' } as const
    expect(sliderFrom(typed, 12_000, stops)).toEqual({ kind: 'percent', mine: 65 })
    expect(sliderFrom({ ...typed, value: '' }, 12_000, stops)).toEqual({
      kind: 'percent',
      mine: 50,
    })
  })
})

describe('sideNames', () => {
  it('says whose share each side is, and who then owes it', () => {
    expect(sideNames('Mei', true)).toEqual({ mine: 'Your share', theirs: 'Mei owes you' })
    expect(sideNames('Mei', false)).toEqual({ mine: 'You owe Mei', theirs: "Mei's share" })
  })
})
