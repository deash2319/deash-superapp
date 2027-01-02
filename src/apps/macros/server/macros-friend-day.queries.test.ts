import { beforeEach, expect, it, vi } from 'vitest'
import type { Nutrition } from '../domain/macros-nutrition.entity'
import { loadFoodDay } from './macros-friend-day.queries'

const found = vi.hoisted(() => ({
  entries: [] as unknown[],
  target: null as unknown,
  burns: [] as unknown[],
  asked: [] as unknown[][],
}))
vi.mock('../infrastructure/macros-food-entry.supabase-repository', () => ({
  createSupabaseFoodEntryRepository: (context: unknown) => ({
    listForPerson: async (...ask: unknown[]) => {
      found.asked.push([context, ...ask])
      return found.entries
    },
  }),
}))
vi.mock('../infrastructure/macros-target.supabase-repository', () => ({
  createSupabaseTargetRepository: () => ({
    findForPerson: async (personId: string) => {
      found.asked.push([personId])
      return found.target
    },
  }),
}))
vi.mock('../infrastructure/macros-burn.supabase-repository', () => ({
  createSupabaseBurnRepository: () => ({
    listForPerson: async (...ask: unknown[]) => {
      found.asked.push(ask)
      return found.burns
    },
  }),
}))

const entry = (eatenOn: string, nutrition: Nutrition) => ({
  eatenOn,
  eatenAt: new Date(`${eatenOn}T04:00:00Z`),
  meal: 'lunch',
  name: 'Chicken rice',
  nutrition,
})
const client = {} as never
const ask = {
  client,
  householdId: 'h1',
  personId: 'p1',
  day: '2027-01-02',
  timeZone: 'Asia/Singapore',
}

beforeEach(() => {
  Object.assign(found, { entries: [], target: null, burns: [], asked: [] })
})

it('adds up the day as Macros does, less what exercise burnt that day', async () => {
  const target = { personId: 'p1', calories: 2000, proteinG: 110, carbsG: 200, fatG: 50 }
  found.target = target
  found.entries = [
    entry('2027-01-02', { calories: 700, proteinG: 40.5, carbsG: 80, fatG: 20 }),
    entry('2027-01-02', { calories: 500, proteinG: 30.2, carbsG: 50, fatG: 10 }),
    entry('2027-01-03', { calories: 999, proteinG: 1, carbsG: 1, fatG: 1 }),
  ]
  found.burns = [
    // 1:30 am on 2 January in Singapore, and late the day before.
    { id: 'a', appSlug: 'fitness', burnedAt: new Date('2027-01-01T17:30:00Z'), kcal: 300 },
    { id: 'b', appSlug: 'fitness', burnedAt: new Date('2027-01-01T15:30:00Z'), kcal: 50 },
  ]
  const day = await loadFoodDay(ask)
  expect(day).toEqual({
    eaten: { calories: 1200, proteinG: 70.7, carbsG: 130, fatG: 30 },
    netCalories: 900,
    target,
  })
  expect(JSON.stringify(day)).not.toContain('Chicken')
})

it('has nothing for a day without food, and no target for someone who never set one', async () => {
  expect(await loadFoodDay(ask)).toEqual({ eaten: null, netCalories: 0, target: null })
})

it('always names the person and the household, as no session does it here', async () => {
  await loadFoodDay(ask)
  expect(found.asked).toContainEqual([
    { client, householdId: 'h1', userId: 'p1' },
    'p1',
    '2027-01-02',
  ])
  expect(found.asked).toContainEqual(['p1'])
  expect(found.asked).toContainEqual(['p1', new Date('2026-12-31T00:00:00Z')])
})
