import { expect, it } from 'vitest'
import { inWeeks, rangeDays } from './health-range.entity'

const TODAY = '2026-12-30'

it('covers whole weeks up to this one', () => {
  const days = rangeDays({ weeks: 4 }, TODAY)
  expect([days[0], days.at(-1), days.length]).toEqual(['2026-12-07', '2027-01-03', 28])
  expect(inWeeks(days).map((week) => week[0])).toEqual([
    '2026-12-07',
    '2026-12-14',
    '2026-12-21',
    '2026-12-28',
  ])
})

it('rounds picked dates out to full weeks, in either order, and stops at this week', () => {
  const picked = rangeDays({ from: '2026-12-16', to: '2026-12-10' }, TODAY)
  expect([picked[0], picked.at(-1)]).toEqual(['2026-12-07', '2026-12-20'])
  const later = rangeDays({ from: '2026-12-29', to: '2027-05-01' }, TODAY)
  expect([later[0], later.at(-1)]).toEqual(['2026-12-28', '2027-01-03'])
  expect(rangeDays({ from: '2027-03-01', to: '2027-05-01' }, TODAY)).toHaveLength(7)
  expect(rangeDays({ from: '1926-12-29', to: TODAY }, TODAY)).toHaveLength(104 * 7)
})
