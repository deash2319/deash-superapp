import { describe, expect, it } from 'vitest'
import { addDays, weekOf } from './health-day.entity'
import {
  dayToAskAbout,
  finishedDays,
  leftToday,
  ledgerOf,
  netOf,
  projectWeek,
  runningTotal,
  statusOf,
  usualWeek,
  type HealthLog,
} from './health-log.entity'

const TODAY = '2026-12-30'
const logOf = (foods: [string, number][], burns: HealthLog['burns'] = []): HealthLog => ({
  name: 'You',
  target: { kcal: 2000, proteinG: 100 },
  foods: foods.map(([day, kcal]) => ({ day, kcal, proteinG: 90 })),
  burns,
})
/** Five full weeks at 1,900 a day up to yesterday, and more when given. */
const steady = (change: Record<string, number | null> = {}) =>
  logOf(
    Array.from({ length: 37 }, (_, index) => addDays('2026-11-23', index)).flatMap((day) => {
      const kcal = day in change ? change[day] : 1900
      return kcal === null || kcal === undefined ? [] : [[day, kcal] as [string, number]]
    }),
  )

describe('netOf', () => {
  it('is eaten, less exercise, less the target', () => {
    const ledger = ledgerOf(
      logOf(
        [
          ['2026-12-28', 1200],
          ['2026-12-28', 700],
        ],
        [{ at: new Date(2026, 11, 28, 19), kcal: 300, name: 'Push' }],
      ),
      TODAY,
    )
    expect(netOf(ledger, '2026-12-28')).toBe(-400)
  })

  it('never reads a day nobody logged as eating nothing', () => {
    const ledger = ledgerOf(steady({ '2026-12-28': null }), TODAY)
    expect(statusOf(ledger, '2026-12-28')).toBe('empty')
    expect(netOf(ledger, '2026-12-28')).toBeNull()
    expect(runningTotal(ledger, weekOf(TODAY)).map(({ total }) => total)).toEqual([
      0, -100, -100, -100, -100, -100, -100,
    ])
  })

  it('leaves today and days before the first food out', () => {
    const ledger = ledgerOf(logOf([[TODAY, 500]]), TODAY)
    expect(statusOf(ledger, TODAY)).toBe('today')
    expect(statusOf(ledger, '2026-12-01')).toBe('before')
    expect(statusOf(ledger, '2026-12-31')).toBe('future')
    expect(finishedDays(ledger, weekOf(TODAY))).toEqual([])
    expect(leftToday(ledger)).toBe(1500)
  })
})

describe('a day that looks half logged', () => {
  const log = steady({ '2026-12-28': 700 })

  it('is asked about, not counted, until the person answers', () => {
    const ledger = ledgerOf(log, TODAY)
    expect(statusOf(ledger, '2026-12-28')).toBe('low')
    expect(dayToAskAbout(ledger, weekOf(TODAY))).toBe('2026-12-28')
    expect(netOf(ledgerOf(log, TODAY, { '2026-12-28': 'all' }), '2026-12-28')).toBe(-1300)
    const out = ledgerOf(log, TODAY, { '2026-12-28': 'out' })
    expect(statusOf(out, '2026-12-28')).toBe('left-out')
    expect(dayToAskAbout(out, weekOf(TODAY))).toBeNull()
  })

  it('counts as it is before there is a usual to compare with', () => {
    const ledger = ledgerOf(
      logOf([
        ['2026-12-21', 1900],
        ['2026-12-28', 700],
      ]),
      TODAY,
    )
    expect(statusOf(ledger, '2026-12-28')).toBe('counted')
  })
})

describe('usualWeek', () => {
  it('needs four full weeks, and skips a week with a gap', () => {
    expect(usualWeek(ledgerOf(steady(), TODAY))).toEqual(Array(7).fill(-100))
    expect(usualWeek(ledgerOf(steady({ '2026-12-01': null }), TODAY))).toHaveLength(7)
    expect(
      usualWeek(ledgerOf(steady({ '2026-12-01': null, '2026-12-09': null }), TODAY)),
    ).toBeNull()
    expect(usualWeek(ledgerOf(logOf([]), TODAY))).toBeNull()
  })
})

describe('projectWeek', () => {
  const ledger = ledgerOf(
    logOf([[TODAY, 1200]], [{ at: new Date(2026, 11, 30, 8), kcal: 300, name: 'Run' }]),
    TODAY,
  )

  it('starts at the target, with exercise done today given back', () => {
    const days = projectWeek(ledger, {}, 350)
    expect(days).toHaveLength(5)
    expect(days[0]).toEqual({ day: TODAY, food: 2300, leastFood: 1200, net: 0 })
    expect(days.every(({ net }) => net === 0)).toBe(true)
  })

  it('takes food and a workout for a day, but never less than was eaten', () => {
    const plans = { [TODAY]: { food: 900 }, '2026-12-31': { food: 1800, hasWorkout: true } }
    const [today, tomorrow] = projectWeek(ledger, plans, 350)
    expect(today).toMatchObject({ food: 1200, net: -1100 })
    expect(tomorrow?.net).toBe(-550)
  })
})
