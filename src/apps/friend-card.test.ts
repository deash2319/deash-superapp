import { expect, it, vi } from 'vitest'
import { answerFriendApp } from './fitness'
import { answerFriend, loadFriendFood } from './friend-card'
import { loadFoodDay } from './macros'

vi.mock('./fitness', () => ({ answerFriendApp: vi.fn(async () => new Response('card')) }))
vi.mock('./macros', () => ({ loadFoodDay: vi.fn() }))

const ask = {
  client: {} as never,
  personId: 'p1',
  householdId: 'h1',
  day: '2027-01-02',
  timeZone: 'Asia/Singapore',
}

it('hands Macros’ day to Fitness in its own words', async () => {
  const eaten = { calories: 900, proteinG: 50, carbsG: 70, fatG: 20 }
  const target = { personId: 'p1', calories: 1800, proteinG: 100, carbsG: 200, fatG: 50 }
  vi.mocked(loadFoodDay).mockResolvedValueOnce({ eaten, target, netCalories: 700 })
  expect(await loadFriendFood(ask)).toEqual({
    eaten: { calories: 900, protein: 50, carbs: 70, fat: 20 },
    target: { calories: 1800, protein: 100, carbs: 200, fat: 50 },
    netCalories: 700,
  })
  vi.mocked(loadFoodDay).mockResolvedValueOnce({ eaten: null, target: null, netCalories: 0 })
  expect(await loadFriendFood(ask)).toEqual({ eaten: null, target: null, netCalories: 0 })
})

it('passes a friend’s request on with that food', async () => {
  const request = new Request('https://hub.example.com/api/friends')
  expect(await (await answerFriend(request)).text()).toBe('card')
  expect(answerFriendApp).toHaveBeenCalledWith(request, loadFriendFood)
})
