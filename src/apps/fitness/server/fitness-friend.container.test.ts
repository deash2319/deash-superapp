// @vitest-environment node
import { headers } from 'next/headers'
import { afterEach, expect, it, vi } from 'vitest'
import { friendApps } from '@/integrations/friends/friend-apps'
import { getViewer } from '@/lib/auth/viewer'
import { createMemoryFriends } from '../application/fitness-friend.memory-repository'
import { hashFriendSecret, newFriendSecret } from '../application/fitness-friend-secret'
import { answerFriendApp, friendsAddress, getSignedInFriends } from './fitness-friend.container'

const memory = createMemoryFriends()
const ME = { personId: 'p1', householdId: 'h1' }

vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: () => ({ role: 'service' }) }))
vi.mock('../infrastructure/fitness-friend.supabase-repository', () => ({
  createSupabaseFriendDoor: () => memory.door,
  createSupabaseFriends: (_: unknown, context: { userId: string; householdId: string }) =>
    memory.forPerson({ personId: context.userId, householdId: context.householdId }),
}))
vi.mock('../infrastructure/fitness-friend-day.supabase-repository', () => ({
  findPersonName: async () => 'Deon Chan',
  listTrainingSince: async () => ({ workouts: [], sets: [], cardio: [], exercises: [] }),
}))

vi.mock('@/lib/auth/viewer', () => ({ getViewer: vi.fn() }))
vi.mock('next/headers', () => ({ headers: vi.fn() }))
vi.mock('@/integrations/friends/friend-apps', () => ({
  friendApps: { get: vi.fn(), post: vi.fn() },
}))
afterEach(() => vi.unstubAllEnvs())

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

const signIn = (userId: string) =>
  vi.mocked(getViewer).mockResolvedValue({
    ok: true,
    value: { client: {}, userId, householdId: 'h1' },
  } as never)

it('gives invites the lasting address, or else the one being visited', async () => {
  vi.mocked(headers).mockResolvedValue(new Headers({ host: 'localhost:3000' }) as never)
  expect(await friendsAddress()).toBe('http://localhost:3000/api/friends')
  vi.mocked(headers).mockResolvedValue(new Headers({ host: 'hub.example.com' }) as never)
  expect(await friendsAddress()).toBe('https://hub.example.com/api/friends')
  vi.stubEnv('VERCEL_PROJECT_PRODUCTION_URL', 'lasting.example.com')
  expect(await friendsAddress()).toBe('https://lasting.example.com/api/friends')
})

it('lets me invite, join and read, and never lets a key out', async () => {
  signIn('p3')
  vi.stubEnv('VERCEL_PROJECT_PRODUCTION_URL', 'hub.example.com')
  const app = await getSignedInFriends()
  expect(await app?.invite()).toMatch(/^https:\/\/hub\.example\.com\/api\/friends#[\w-]{43}$/)

  const theirKey = newFriendSecret()
  vi.mocked(friendApps.post).mockResolvedValue({
    status: 200,
    data: { fc: 1, name: 'Ant', key: theirKey },
  })
  vi.mocked(friendApps.get).mockResolvedValue({ status: 200, data: { fc: 1, name: 'Ant' } })
  const joined = await app?.join(`https://ant.example.com/f#${newFriendSecret()}`)
  expect(joined).toEqual({ ok: true, value: { name: 'Ant' } })
  expect(friendApps.post).toHaveBeenCalledWith(
    'https://ant.example.com/f',
    expect.objectContaining({ name: 'Deon', url: 'https://hub.example.com/api/friends' }),
  )
  const seen = JSON.stringify([joined, await app?.listFriends(), await app?.readFriends()])
  expect(seen).toContain('Ant')
  expect(seen).not.toContain(theirKey)
  expect(seen).not.toContain('example.com')
})

it('previews the very card a friend gets', async () => {
  signIn('p1')
  const app = await getSignedInFriends()
  const preview = await app?.previewCard(loadFood)
  const key = newFriendSecret()
  await memory.forPerson(ME).addLink({
    name: 'Cat',
    url: 'https://cat.example.com',
    theirKey: 'k',
    myKeyHash: await hashFriendSecret(key),
  })
  const headersWithKey = { authorization: `Bearer ${key}` }
  const sent = await answerFriendApp(new Request(URL, { headers: headersWithKey }), loadFood)
  expect(await sent.json()).toEqual(preview)
})

it('is null signed out', async () => {
  vi.mocked(getViewer).mockResolvedValue({ ok: false, error: 'signed-out' })
  expect(await getSignedInFriends()).toBeNull()
})
