import { beforeEach, expect, it, vi } from 'vitest'
import type { Viewer } from '@/lib/auth/viewer'
import type { SavedSharing } from '../application/fitness-friend.repository'
import type { SharedItem } from '../domain/fitness-friend-sharing.entity'
import type { Workout } from '../domain/fitness-workout.entity'
import { listTrainingSince } from '../infrastructure/fitness-friend-day.supabase-repository'
import { loadOwnCard } from './fitness-friend-card.queries'

vi.mock('../infrastructure/fitness-friend-day.supabase-repository', () => ({
  findPersonName: async () => 'Deon Chan',
  listTrainingSince: vi.fn(),
}))

const workout = (id: string, startedAt: string): Workout => ({
  id,
  personId: 'p1',
  kind: 'lift',
  name: id,
  routineDayId: null,
  startedAt: new Date(startedAt),
  endedAt: new Date(new Date(startedAt).getTime() + 3_600_000),
  note: 'private',
  calories: null,
})
const owner = { personId: 'p1', householdId: 'h1' }
const client = {} as Viewer['client']
const loadFood = vi.fn(async () => ({
  eaten: { calories: 900, protein: 50, carbs: 1, fat: 1 },
  netCalories: 900,
  target: { calories: 1800, protein: 100, carbs: 1, fat: 1 },
}))
const sharing = (...items: SharedItem[]): SavedSharing => ({
  isPaused: false,
  items,
  timeZone: 'Asia/Singapore',
})
// Half past midnight on 2 January in Singapore; still 1 January in UTC.
const now = new Date('2027-01-01T16:30:00Z')

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(listTrainingSince).mockResolvedValue({
    workouts: [
      workout('Yesterday', '2027-01-01T10:00:00Z'),
      workout('After midnight', '2027-01-01T16:05:00Z'),
    ],
    sets: [],
    cardio: [],
    exercises: [],
  })
})

it('works out today where the person is, not where the server is', async () => {
  const card = await loadOwnCard({
    client,
    owner,
    sharing: sharing('workouts', 'calories', 'progress'),
    loadFood,
    now,
  })
  expect(card).toMatchObject({
    name: 'Deon',
    app: 'Our Hub',
    day: '2027-01-02',
    hour: 0,
    sessions: [{ title: 'After midnight' }],
    numbers: { kcal: 900 },
    levels: { kcal: 2 },
  })
  expect(loadFood).toHaveBeenCalledWith({
    ...owner,
    client,
    day: '2027-01-02',
    timeZone: 'Asia/Singapore',
  })
  expect(JSON.stringify(card)).not.toContain('private')
})

it('reads nothing that is switched off', async () => {
  const card = await loadOwnCard({ client, owner, sharing: sharing('progress'), loadFood, now })
  expect(card).toMatchObject({ numbers: {}, levels: {} })
  expect(card).not.toHaveProperty('sessions')
  expect(listTrainingSince).not.toHaveBeenCalled()
  expect(loadFood).not.toHaveBeenCalled()
})

it('reads nothing while paused, and shares nothing for someone who never chose', async () => {
  const paused = { ...sharing('workouts', 'calories'), isPaused: true }
  expect(await loadOwnCard({ client, owner, sharing: paused, loadFood, now })).toEqual({
    fc: 1,
    name: 'Deon',
    app: 'Our Hub',
    away: true,
  })
  expect(await loadOwnCard({ client, owner, sharing: null, loadFood, now })).toMatchObject({
    day: '2027-01-02',
    numbers: {},
  })
  expect(loadFood).not.toHaveBeenCalled()
  expect(listTrainingSince).not.toHaveBeenCalled()
})
