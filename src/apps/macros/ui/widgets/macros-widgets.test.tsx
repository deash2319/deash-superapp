import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { FoodEntry } from '../../domain/macros-food-entry.entity'
import type { BothLogs, MacrosLog } from '../../server/macros-logs.queries'
import { macrosCaloriesLeftWidget } from './macros-calories-left.widget'
import { macrosWeekWidget } from './macros-week.widget'

const db = vi.hoisted(() => ({ logs: null as unknown }))
vi.mock('../../server/macros-logs.queries', () => ({ loadBothLogs: async () => db.logs }))
vi.mock('@/lib/hub-widgets/hub-widget-day', () => ({
  getWidgetDay: async () => ({
    now: new Date('2026-12-28T09:00:00Z'),
    timeZone: 'Asia/Singapore',
    today: '2026-12-28',
  }),
}))

const eaten = (eatenOn: string, calories: number): FoodEntry => ({
  id: `${eatenOn}${calories}`,
  personId: 'me',
  eatenOn,
  eatenAt: new Date(`${eatenOn}T04:00:00Z`),
  meal: 'lunch',
  name: 'rice bowl',
  eatenPercent: null,
  nutrition: { calories, proteinG: 0, carbsG: 0, fatG: 0 },
  estimateSource: 'manual',
  aiConfidence: null,
  note: null,
  photoPath: null,
  photoUrl: null,
})
const log = (entries: FoodEntry[], burnt = 0): MacrosLog => ({
  targets: { calories: 2000, proteinG: 120, carbsG: 200, fatG: 60 },
  usesDefaultTargets: false,
  entries,
  burns: burnt
    ? [{ id: 'b1', appSlug: 'fitness', burnedAt: new Date('2026-12-28T03:00:00Z'), kcal: burnt }]
    : [],
  marks: [],
})
const logs = (own: MacrosLog, other: BothLogs['other'] = null): BothLogs => ({ own, other })

beforeEach(() => {
  db.logs = logs(log([]))
})

describe('Calories left', () => {
  it('gives back what was burnt, as Macros does', async () => {
    db.logs = logs(log([eaten('2026-12-28', 1240), eaten('2026-12-27', 900)], 300))
    render(await macrosCaloriesLeftWidget.Body())
    const link = screen.getByRole('link', { name: /Calories left/ })
    expect(link).toHaveAttribute('href', '/macros')
    expect(link).toHaveTextContent('1,060')
    expect(link).toHaveTextContent('1,240 eaten of 2,000, 300 burnt')
  })

  it('says how much over', async () => {
    db.logs = logs(log([eaten('2026-12-28', 2150)]))
    render(await macrosCaloriesLeftWidget.Body())
    expect(screen.getByRole('link', { name: /Calories over/ })).toHaveTextContent('150')
  })
})

describe('Calories, last 7 days', () => {
  it('shows what you ate, and a day with nothing logged as such', async () => {
    db.logs = logs(log([eaten('2026-12-28', 700), eaten('2026-12-28', 500)]), {
      name: 'Alex',
      log: log([eaten('2026-12-28', 999)]),
    })
    render(await macrosWeekWidget.Body())
    expect(screen.getByRole('button', { name: 'Today: you, 1,200 kcal' })).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Sun 27 Dec: you, nothing logged' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('switch', { name: 'Show Alex' })).toBeInTheDocument()
  })
})
