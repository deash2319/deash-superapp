// @vitest-environment node
import { expect, it, vi } from 'vitest'
import { createMemoryFriends } from '../application/fitness-friend.memory-repository'
import { hashFriendSecret, newFriendSecret } from '../application/fitness-friend-secret'
import { answerFriendApp } from './fitness-friend.container'

const memory = createMemoryFriends()
const ME = { personId: 'p1', householdId: 'h1' }

vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: () => ({ role: 'service' }) }))
vi.mock('../infrastructure/fitness-friend.supabase-repository', () => ({
  createSupabaseFriendDoor: () => memory.door,
}))
vi.mock('../infrastructure/fitness-friend-day.supabase-repository', () => ({
  findPersonName: async () => 'Deon Chan',
  listTrainingSince: async () => ({ workouts: [], sets: [], cardio: [], exercises: [] }),
}))

const loadFood = vi.fn(async () => ({
  eaten: { calories: 900, protein: 50, carbs: 70, fat: 20 },
  netCalories: 900,
  target: null,
}))
const URL = 'https://hub.example.com/api/friends'

it('answers a friend’s key with that person’s card, holding only what they share', async () => {
  const key = newFriendSecret()
  const mine = memory.forPerson(ME)
  await mine.saveSharing({ items: ['workouts', 'protein'] })
  await mine.addLink({
    name: 'Ant',
    url: 'https://ant.example.com',
    theirKey: 'k',
    myKeyHash: await hashFriendSecret(key),
  })
  const headers = { authorization: `Bearer ${key}` }
  const response = await answerFriendApp(new Request(URL, { headers }), loadFood)
  expect(response.status).toBe(200)
  expect(await response.json()).toMatchObject({
    name: 'Deon',
    sessions: [],
    numbers: { protein_g: 50 },
  })
  expect(loadFood).toHaveBeenCalledWith(expect.objectContaining(ME))
})

it('answers an invite with a first name and a key that works', async () => {
  const code = newFriendSecret()
  await memory.forPerson(ME).saveInvite({
    codeHash: await hashFriendSecret(code),
    expiresAt: new Date(Date.now() + 60_000),
  })
  const connect = { fc: 1, do: 'connect', invite: code, key: newFriendSecret() }
  const response = await answerFriendApp(
    new Request(URL, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ ...connect, name: 'Bee', url: 'https://bee.example.com/f' }),
    }),
    loadFood,
  )
  const hello = (await response.json()) as { name: string; key: string }
  expect(hello.name).toBe('Deon')
  const headers = { authorization: `Bearer ${hello.key}` }
  expect((await answerFriendApp(new Request(URL, { headers }), loadFood)).status).toBe(200)
})
