import { describe, expect, it } from 'vitest'
import {
  firstName,
  friendSharingSchema,
  levelOf,
  NOTHING_SHARED,
  ownCard,
  sharesFood,
  sharesWorkouts,
  SHARED_ITEMS,
  type FriendFoodDay,
  type SharedItem,
} from './fitness-friend-sharing.entity'

const food: FriendFoodDay = {
  eaten: { calories: 2050, protein: 112, carbs: 200, fat: 60 },
  netCalories: 1700,
  target: { calories: 2000, protein: 110, carbs: 220, fat: 50 },
}
const today = {
  name: 'Deon',
  app: 'Our Hub',
  day: '2027-01-02',
  hour: 21,
  sessions: [{ type: 'gym' as const, title: 'Push day', minutes: 50, km: null, muscles: [] }],
  food,
}
const on = (...items: SharedItem[]) => ({ isPaused: false, items })

describe('ownCard', () => {
  it('holds nothing but the name and the time with every switch off', () => {
    expect(ownCard(today, NOTHING_SHARED)).toEqual({
      fc: 1,
      name: 'Deon',
      app: 'Our Hub',
      day: '2027-01-02',
      hour: 21,
      numbers: {},
      levels: {},
    })
  })

  it('holds what Deon agreed to, and no more', () => {
    const card = ownCard(today, on('workouts', 'calories', 'protein', 'progress'))
    expect(card).toMatchObject({
      sessions: [{ title: 'Push day' }],
      numbers: { kcal: 2050, protein_g: 112 },
      // Calories go by what is left after exercise, as in Macros.
      levels: { kcal: 3, protein: 4 },
    })
    expect(JSON.stringify(card)).not.toMatch(/carbs|fat|2000|110/)
  })

  it.each(SHARED_ITEMS.filter((item) => item !== 'progress'))('shares %s alone', (item) => {
    const card = ownCard(today, on(item))
    if (card.away) throw new Error('expected an open card')
    expect(Object.keys(card.numbers)).toHaveLength(item === 'workouts' ? 0 : 1)
    expect('sessions' in card).toBe(item === 'workouts')
    expect(card.levels).toEqual({})
  })

  it('shares no progress for totals that are off', () => {
    expect(ownCard(today, on('progress'))).toMatchObject({ numbers: {}, levels: {} })
  })

  it('says nothing is logged yet, rather than zero', () => {
    const empty = { ...today, sessions: [], food: { ...food, eaten: null, netCalories: 0 } }
    expect(ownCard(empty, on('workouts', 'calories', 'progress'))).toMatchObject({
      sessions: [],
      numbers: { kcal: null },
      levels: { kcal: null },
    })
  })

  it('leaves progress out without a target of their own', () => {
    const card = ownCard({ ...today, food: { ...food, target: null } }, on('protein', 'progress'))
    expect(card).toMatchObject({ numbers: { protein_g: 112 }, levels: {} })
    const noFat = { ...food, target: { calories: 2000, protein: 110, carbs: 220, fat: 0 } }
    expect(ownCard({ ...today, food: noFat }, on('fat', 'progress'))).toMatchObject({ levels: {} })
  })

  it('says only "away" while paused', () => {
    expect(ownCard(today, { isPaused: true, items: [...SHARED_ITEMS] })).toEqual({
      fc: 1,
      name: 'Deon',
      app: 'Our Hub',
      away: true,
    })
  })
})

it.each([
  [0, 0],
  [499, 0],
  [500, 1],
  [1999, 3],
  [2000, 4],
  [2499, 4],
  [2500, 5],
  [9000, 5],
  [-50, 0],
])('puts %i of 2,000 at level %i', (value, level) => {
  expect(levelOf(value, 2000)).toBe(level)
})

it('has no level without a target', () => {
  expect(levelOf(10, 0)).toBeNull()
})

it('reads only what is switched on, and nothing while paused', () => {
  expect(sharesFood(on('protein'))).toBe(true)
  expect(sharesFood(on('workouts', 'progress'))).toBe(false)
  expect(sharesWorkouts(on('workouts'))).toBe(true)
  expect(sharesWorkouts({ isPaused: true, items: ['workouts'] })).toBe(false)
  expect(sharesFood({ isPaused: true, items: ['protein'] })).toBe(false)
})

it('saves the switches once each and in order', () => {
  const sent = { isPaused: false, items: ['fat', 'workouts', 'fat'] }
  expect(friendSharingSchema.parse(sent).items).toEqual(['workouts', 'fat'])
  expect(friendSharingSchema.safeParse({ isPaused: false, items: ['weight'] }).success).toBe(false)
})

it('tells friends a first name only', () => {
  expect(firstName(' Deon Chan ')).toBe('Deon')
  expect(firstName('')).toBe('')
})
