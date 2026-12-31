import { describe, expect, it } from 'vitest'
import { addDays, weekOf } from './health-day.entity'
import {
  dayToAskAbout,
  finishedDays,
  leftToday,
  ledgerOf,
  netOf,
  paceOf,
  projectWeek,
  runningTotal,
  statusOf,
  usualWeek,
  type HealthLog,
  type HealthMeal,
} from './health-log.entity'

const TODAY = '2026-12-30'
const logOf = (
  foods: [string, number, HealthMeal?][],
  burns: HealthLog['burns'] = [],
  marks: Partial<Pick<HealthLog, 'skips' | 'answers'>> = {},
): HealthLog => ({
  name: 'You',
  target: { kcal: 2000, proteinG: 100 },
  foods: foods.map(([day, kcal, meal = 'lunch']) => ({ day, kcal, proteinG: 90, meal })),
  burns,
  skips: [],
  answers: {},
  ...marks,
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
    expect(netOf(ledgerOf({ ...log, answers: { '2026-12-28': 'all' } }, TODAY), '2026-12-28')).toBe(
      -1300,
    )
    const out = ledgerOf({ ...log, answers: { '2026-12-28': 'out' } }, TODAY)
    expect(statusOf(out, '2026-12-28')).toBe('left-out')
    expect(dayToAskAbout(out, weekOf(TODAY))).toBeNull()
  })

  it('is asked about under half the target, until there are four of its weekday to go by', () => {
    const early = (kcal: number) =>
      statusOf(
        ledgerOf(
          logOf([
            ['2026-12-21', 1900],
            ['2026-12-28', kcal],
          ]),
          TODAY,
        ),
        '2026-12-28',
      )
    expect(early(999)).toBe('low')
    expect(early(1000)).toBe('counted')
    // Someone who usually eats 900 on a Monday isn't asked about 700.
    const small = logOf(
      [0, 7, 14, 21, 28].map((back) => [addDays('2026-12-28', -back), back === 0 ? 700 : 900]),
    )
    expect(statusOf(ledgerOf(small, TODAY), '2026-12-28')).toBe('counted')
  })
})

describe('meals marked skipped', () => {
  const DAY = '2026-12-28'
  const skip = (...meals: ('breakfast' | 'lunch' | 'dinner')[]) => ({
    skips: meals.map((meal) => ({ day: DAY, meal })),
  })
  const before: [string, number][] = [['2026-12-21', 1900]]

  it('explain a small day once every meal without food has one', () => {
    const lunchOnly: [string, number, HealthMeal?][] = [...before, [DAY, 700, 'lunch']]
    const status = (marks: ReturnType<typeof skip>) =>
      statusOf(ledgerOf(logOf(lunchOnly, [], marks), TODAY), DAY)
    expect(status(skip('breakfast'))).toBe('low')
    expect(status(skip('breakfast', 'dinner'))).toBe('counted')
    // With food at every meal there is nothing for a mark to explain.
    const all: typeof lunchOnly = (['breakfast', 'lunch', 'dinner'] as const).map((meal) => [
      DAY,
      200,
      meal,
    ])
    expect(statusOf(ledgerOf(logOf([...before, ...all], [], skip('lunch')), TODAY), DAY)).toBe(
      'low',
    )
  })

  it('never count a day without food as all under, until the person says so', () => {
    const marks = skip('breakfast', 'lunch', 'dinner')
    const ledger = ledgerOf(logOf(before, [], marks), TODAY)
    expect(statusOf(ledger, DAY)).toBe('skipped')
    expect(netOf(ledger, DAY)).toBeNull()
    expect(dayToAskAbout(ledger, weekOf(TODAY))).toBe(DAY)
    const said = ledgerOf(logOf(before, [], { ...marks, answers: { [DAY]: 'all' } }), TODAY)
    expect(netOf(said, DAY)).toBe(-2000)
  })

  it('leave a day with nothing at all empty, whatever was said', () => {
    const ledger = ledgerOf(logOf(before, [], { answers: { [DAY]: 'all' } }), TODAY)
    expect(statusOf(ledger, DAY)).toBe('empty')
  })
})

describe('paceOf', () => {
  it('is the average of the days that count, and how many they are', () => {
    const ledger = ledgerOf(steady({ '2026-12-28': null }), TODAY)
    expect(paceOf(ledger, weekOf(TODAY))).toEqual({ total: -100, counted: 1, of: 7, average: -100 })
    expect(paceOf(ledger, weekOf('2026-12-23'))).toEqual({
      total: -700,
      counted: 7,
      of: 7,
      average: -100,
    })
    expect(paceOf(ledger, ['2026-12-28'])).toEqual({ total: 0, counted: 0, of: 1, average: 0 })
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
