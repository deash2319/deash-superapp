import { describe, expect, it } from 'vitest'
import { addDays } from './health-day.entity'
import { ledgerOf, type HealthLog } from './health-log.entity'
import { rangeDays } from './health-range.entity'
import { against, rangeRecap, signed, weekRecap } from './health-words.entity'

const TODAY = '2026-12-30'
const logOf = (foods: [string, number][], burns: HealthLog['burns'] = []): HealthLog => ({
  name: 'You',
  target: { kcal: 2000, proteinG: 100 },
  foods: foods.map(([day, kcal]) => ({ day, kcal, proteinG: 0 })),
  burns,
})

it('says under and over in words and signs', () => {
  expect([against(-1240), against(120), against(0.2)]).toEqual([
    '1,240 under',
    '120 over',
    'on target',
  ])
  expect([signed(-340), signed(120), signed(0)]).toEqual(['−340', '+120', '0'])
})

describe('weekRecap', () => {
  it('tells food from exercise, and which day moved it most', () => {
    const ledger = ledgerOf(
      logOf(
        [
          ['2026-12-28', 2200],
          ['2026-12-29', 1900],
        ],
        [{ at: new Date(2026, 11, 28, 19), kcal: 500, name: 'Push' }],
      ),
      TODAY,
    )
    expect(weekRecap(ledger)).toBe(
      'Food came to 100 over and exercise took off 500, so you are 400 under. Monday moved it most.',
    )
  })

  it('says how last week ended before a day of this one is over', () => {
    const ledger = ledgerOf(logOf([['2026-12-22', 1700]]), '2026-12-28')
    expect(weekRecap(ledger)).toMatch(/^Last week ended 300 under\. Nothing is counted/)
    expect(weekRecap(ledgerOf(logOf([]), TODAY))).toMatch(/^Nothing is counted/)
  })
})

describe('rangeRecap', () => {
  it('won’t guess at patterns from a few days', () => {
    const ledger = ledgerOf(logOf([['2026-12-28', 1700]]), TODAY)
    expect(rangeRecap(ledger, rangeDays({ weeks: 4 }, TODAY))).toMatch(/only a few days/)
  })

  it('names the weekday that runs highest', () => {
    const foods = Array.from({ length: 21 }, (_, index): [string, number] => {
      const day = addDays('2026-12-07', index)
      return [day, index % 7 === 5 ? 2300 : 1900]
    })
    expect(rangeRecap(ledgerOf(logOf(foods), TODAY), rangeDays({ weeks: 4 }, TODAY))).toBe(
      'Saturdays run highest, at about 300 over on average. 3 of 21 days went over target, and the total is 900 under.',
    )
  })
})
