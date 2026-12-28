import { describe, expect, it } from 'vitest'
import {
  formatPercent,
  isSplitPercent,
  otherPercentOf,
  owedByPercent,
  percentFor,
  restOf,
  roundPercent,
  splitChoiceFor,
  splitModeFor,
  toPercent,
} from './money-split.entity'
import { SPLIT_CHOICES } from './money.constants'

const deonCovers65 = { personId: 'deon', percent: 65 }

describe('percentages', () => {
  it('keeps two decimals, with no floating point tail', () => {
    expect(roundPercent(33.333)).toBe(33.33)
    expect(restOf(64.35)).toBe(35.65)
    expect(restOf(100)).toBe(0)
  })

  it('accepts 0 to 100 with at most two decimals', () => {
    expect([0, 0.01, 35, 62.5, 33.33, 100].every(isSplitPercent)).toBe(true)
    expect([-1, 100.01, 33.333, Number.NaN, Infinity].some(isSplitPercent)).toBe(false)
  })

  it.each([
    ['65', 65],
    [' 65% ', 65],
    ['62.5', 62.5],
    ['62.', 62],
    ['.5', 0.5],
    ['0', 0],
    ['100', 100],
    ['', null],
    ['.', null],
    ['101', null],
    ['-5', null],
    ['33.333', null],
    ['1e1', null],
    ['half', null],
  ])('reads %j as %j', (text, percent) => {
    expect(toPercent(text)).toBe(percent)
  })

  it('writes a percentage the short way', () => {
    expect(formatPercent(65)).toBe('65%')
    expect(formatPercent(62.5)).toBe('62.5%')
  })
})

describe('who covers what', () => {
  it('gives each person their side, and half each with no split set', () => {
    expect(percentFor(deonCovers65, 'deon')).toBe(65)
    expect(percentFor(deonCovers65, 'ash')).toBe(35)
    expect(percentFor(null, 'ash')).toBe(50)
  })

  it('stays with the person whoever pays: Ash owes 35%, or Deon owes 65%', () => {
    expect(otherPercentOf(deonCovers65, 'deon')).toBe(35)
    expect(otherPercentOf(deonCovers65, 'ash')).toBe(65)
    const ashCovers35 = { personId: 'ash', percent: 35 }
    expect(otherPercentOf(ashCovers35, 'deon')).toBe(35)
    expect(otherPercentOf(ashCovers35, 'ash')).toBe(65)
  })
})

describe('owedByPercent', () => {
  it.each([
    [200_000, 50, 100_000],
    [200_000, 35, 70_000],
    [7000, 100, 7000],
    [7000, 0, 0],
    [1, 50, 0],
    [1, 99.99, 0],
    [1, 100, 1],
    [1001, 35, 350],
    [999, 33.33, 332],
    [10_000, 29, 2900],
    [10_000, 57, 5700],
  ])('%i cents at %f%% is %i', (cents, percent, owed) => {
    expect(owedByPercent(cents, percent)).toBe(owed)
  })

  it('is exact to the cent for every percentage, however the amount falls', () => {
    const wrong: string[] = []
    for (const cents of [1, 3, 99, 101, 1001, 4201, 7000, 123_457, 99_999_999, 9_876_543_211]) {
      for (let parts = 0; parts <= 10_000; parts += 1) {
        const exact = Number((BigInt(cents) * BigInt(parts)) / BigInt(10_000))
        const percent = roundPercent(parts / 100)
        const mine = owedByPercent(cents, percent)
        const theirs = owedByPercent(cents, restOf(percent))
        // Never more than a share, and the two never ask for more than the bill.
        const isRight = mine === exact && mine + theirs <= cents && cents - mine - theirs <= 1
        if (!isRight) wrong.push(`${cents} at ${percent}`)
      }
    }
    expect(wrong).toEqual([])
  })
})

describe('choices in the form', () => {
  it('names a person, so "All for you" means you owe it only when they paid', () => {
    expect(splitModeFor('all-me', { paidBy: 'ash', meId: 'deon' })).toBe('all-theirs')
    expect(splitModeFor('all-me', { paidBy: 'deon', meId: 'deon' })).toBe('all-mine')
    expect(splitModeFor('all-partner', { paidBy: 'deon', meId: 'deon' })).toBe('all-theirs')
    expect(splitModeFor('all-partner', { paidBy: 'ash', meId: 'deon' })).toBe('all-mine')
    expect(splitModeFor('percent', { paidBy: 'ash', meId: 'deon' })).toBe('percent')
  })

  it('shows every saved split as the choice it was made with, whoever paid', () => {
    for (const paidBy of ['deon', 'ash']) {
      for (const choice of SPLIT_CHOICES) {
        const who = { paidBy, meId: 'deon' }
        expect(splitChoiceFor(splitModeFor(choice, who), who)).toBe(choice)
      }
    }
  })
})
