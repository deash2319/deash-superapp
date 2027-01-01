// @vitest-environment node
import { describe, expect, it, vi } from 'vitest'
import type { Burn } from '../domain/macros-burn.entity'
import type { FoodEntry } from '../domain/macros-food-entry.entity'
import {
  burnedOnDay,
  createMacrosAssistantSource,
  forBoth,
  summariseToday,
  summariseWeek,
  todayIn,
  type MacrosLog,
} from './macros.assistant'

// The reads ask the database as the signed-in person; here the repositories answer from `db.rows`,
// filtered by person as the real ones are, and the hub names the other person.
const db = vi.hoisted(() => ({
  getViewer: vi.fn(),
  getHubContext: vi.fn(),
  entries: [] as FoodEntry[],
  targets: {} as Record<
    string,
    { calories: number; proteinG: number; carbsG: number; fatG: number }
  >,
}))
vi.mock('@/lib/auth/viewer', () => ({ getViewer: db.getViewer }))
vi.mock('@/lib/hub-context/hub-context.queries', () => ({ getHubContext: db.getHubContext }))
vi.mock('../infrastructure/macros-food-entry.supabase-repository', () => ({
  createSupabaseFoodEntryRepository: () => ({
    listForPerson: async (personId: string, since: string) =>
      db.entries.filter((entry) => entry.personId === personId && entry.eatenOn >= since),
  }),
}))
vi.mock('../infrastructure/macros-target.supabase-repository', () => ({
  createSupabaseTargetRepository: () => ({
    findForPerson: async (personId: string) => db.targets[personId] ?? null,
  }),
}))
vi.mock('../infrastructure/macros-day-mark.supabase-repository', () => ({
  createSupabaseDayMarkRepository: () => ({ listForPerson: async () => [] }),
}))
vi.mock('../infrastructure/macros-burn.supabase-repository', () => ({
  createSupabaseBurnRepository: () => ({ listForPerson: async () => [] }),
}))

const ZONE = 'Asia/Singapore'
const TODAY = '2026-12-21'

const entry = (
  id: string,
  personId: string,
  eatenOn: string,
  name: string,
  calories: number,
  meal: FoodEntry['meal'] = 'lunch',
): FoodEntry => ({
  id,
  personId,
  eatenOn,
  eatenAt: new Date(`${eatenOn}T04:00:00Z`),
  meal,
  name,
  eatenPercent: null,
  nutrition: { calories, proteinG: 20, carbsG: 50, fatG: 10 },
  estimateSource: 'manual',
  aiConfidence: null,
  note: 'private note',
  photoPath: '2026/secret-photo.jpg',
  photoUrl: null,
})

const targets = { calories: 2000, proteinG: 120, carbsG: 200, fatG: 60 }
// 21 Dec 01:00 UTC is 9am in Singapore; 20 Dec 17:00 UTC is already 21 Dec there too.
const burns: Burn[] = [
  { id: 'b1', appSlug: 'fitness', burnedAt: new Date('2026-12-21T01:00:00Z'), kcal: 250 },
  { id: 'b2', appSlug: 'fitness', burnedAt: new Date('2026-12-20T17:00:00Z'), kcal: 100 },
  { id: 'b3', appSlug: 'fitness', burnedAt: new Date('2026-12-20T10:00:00Z'), kcal: 400 },
]

const log: MacrosLog = {
  targets,
  usesDefaultTargets: false,
  entries: [
    entry('e1', 'deon', TODAY, 'Chicken rice', 600),
    entry('e2', 'deon', TODAY, 'Kaya toast', 400, 'breakfast'),
    entry('e3', 'deon', '2026-12-18', 'Laksa', 1900),
  ],
  burns,
  marks: [
    { personId: 'deon', day: TODAY, said: 'skipped', meal: 'dinner' },
    { personId: 'deon', day: '2026-12-18', said: 'out', meal: null },
  ],
}

describe('todayIn and burnedOnDay', () => {
  it('uses the asker’s day, not the server’s', () => {
    expect(todayIn({ now: new Date('2026-12-20T17:00:00Z'), timeZone: ZONE })).toBe(TODAY)
    expect(burnedOnDay(burns, TODAY, ZONE)).toBe(350)
    expect(burnedOnDay(burns, '2026-12-20', ZONE)).toBe(400)
  })
})

describe('summariseToday', () => {
  it('gives today’s meals, totals against targets and exercise burnt', () => {
    expect(summariseToday(log, TODAY, ZONE)).toEqual({
      date: TODAY,
      targets,
      usesDefaultTargets: false,
      eaten: { calories: 1000, proteinG: 40, carbsG: 100, fatG: 20 },
      caloriesLeft: 1000,
      burnedKcal: 350,
      meals: [
        {
          meal: 'Breakfast',
          calories: 400,
          foods: [{ name: 'Kaya toast', calories: 400, proteinG: 20 }],
        },
        {
          meal: 'Lunch',
          calories: 600,
          foods: [{ name: 'Chicken rice', calories: 600, proteinG: 20 }],
        },
      ],
      skippedMeals: ['Dinner'],
    })
  })

  it('keeps photos, notes and ids out', () => {
    const text = JSON.stringify(summariseToday(log, TODAY, ZONE))
    expect(text).not.toContain('secret-photo')
    expect(text).not.toContain('private note')
    expect(text).not.toContain('e1')
  })
})

describe('summariseWeek', () => {
  it('gives each of the last 7 days, averages and days near target', () => {
    const week = summariseWeek(log, TODAY, ZONE)
    expect(week.days.map((day) => day.date)).toEqual([
      '2026-12-15',
      '2026-12-16',
      '2026-12-17',
      '2026-12-18',
      '2026-12-19',
      '2026-12-20',
      '2026-12-21',
    ])
    expect(week.days[3]).toMatchObject({
      date: '2026-12-18',
      weekday: 'Fri',
      logged: true,
      calories: 1900,
    })
    expect(week.days[5]).toMatchObject({ logged: false, calories: 0, burnedKcal: 400 })
    expect(week.daysLogged).toBe(2)
    // 18 Dec was left out, so it is shown but doesn't change the average.
    expect(week.days[3]).toMatchObject({ isLeftOut: true })
    expect(week.daysCounted).toBe(1)
    expect(week.averageOnCountedDays.calories).toBe(1000)
    expect(week.daysNearCalorieTarget).toBe(0)
  })
})

describe('forBoth', () => {
  it('labels the asker’s log and the other person’s with their name', () => {
    const count = (l: MacrosLog) => ({ entries: l.entries.length })
    expect(
      forBoth({ own: log, other: { name: 'Ash', log: { ...log, entries: [] } } }, count),
    ).toEqual({
      asker: { entries: 3 },
      otherPerson: { name: 'Ash', entries: 0 },
    })
  })
})

describe('macros assistant source', () => {
  const source = createMacrosAssistantSource({ slug: 'macros', name: 'Macros' })
  const context = { now: new Date('2026-12-21T06:00:00Z'), timeZone: ZONE }

  it('offers two reads under its own slug', () => {
    expect(source.reads.map((read) => read.id)).toEqual(['macros.today', 'macros.week'])
    expect(source.suggestions.length).toBeGreaterThan(0)
  })

  it('reads each person’s own food under their own label, with default targets when unset', async () => {
    db.getViewer.mockResolvedValue({
      ok: true,
      value: { userId: 'deon', householdId: 'h', client: {} },
    })
    db.getHubContext.mockResolvedValue({
      members: [
        { id: 'deon', name: 'Deon', colour: null, isYou: true },
        { id: 'ash', name: 'Ash', colour: null, isYou: false },
      ],
    })
    db.entries = [
      entry('d1', 'deon', TODAY, 'Deon lunch', 700),
      entry('a1', 'ash', TODAY, 'Ash lunch', 500),
    ]
    db.targets = { deon: targets }
    const result = (await source.reads[0]?.run(context)) as {
      asker: ReturnType<typeof summariseToday>
      otherPerson: (ReturnType<typeof summariseToday> & { name: string }) | null
    }
    expect(result.asker.meals[0]?.foods.map((f) => f.name)).toEqual(['Deon lunch'])
    expect(result.asker.usesDefaultTargets).toBe(false)
    expect(result.otherPerson?.name).toBe('Ash')
    expect(result.otherPerson?.meals[0]?.foods.map((f) => f.name)).toEqual(['Ash lunch'])
    expect(result.otherPerson?.usesDefaultTargets).toBe(true)
  })

  it('reads only the asker when there is nobody else', async () => {
    db.getViewer.mockResolvedValue({
      ok: true,
      value: { userId: 'deon', householdId: 'h', client: {} },
    })
    db.getHubContext.mockResolvedValue(null)
    const result = (await source.reads[1]?.run(context)) as { otherPerson: unknown }
    expect(result.otherPerson).toBeNull()
  })

  it('throws when nobody is signed in, so Ask reports the read as failed', async () => {
    db.getViewer.mockResolvedValue({ ok: false, error: 'signed-out' })
    await expect(source.reads[0]?.run(context)).rejects.toThrow('signed-out')
  })
})
