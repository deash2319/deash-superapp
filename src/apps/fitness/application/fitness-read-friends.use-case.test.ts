import { expect, it } from 'vitest'
import { createFriendWorld } from './fitness-friend-test-apps'
import { readFriends } from './fitness-read-friends.use-case'

const setup = async () => {
  const world = createFriendWorld()
  const sharing = { isOn: true }
  const ant = world.open('Ant', () =>
    sharing.isOn
      ? { numbers: { steps: 10_000 }, levels: { water: 4 }, weight_kg: 70 }
      : { away: true, numbers: { steps: 1 } },
  )
  const deon = world.open('Deon', () => ({}))
  await deon.join(await ant.invite())
  return { ant, deon, sharing }
}

it('shows each friend’s card, with nothing that is not on the list', async () => {
  const { deon } = await setup()
  const [ant] = await deon.read()
  expect(ant).toMatchObject({
    state: 'ok',
    card: { numbers: { steps: 10_000 }, levels: { water: 4 } },
  })
  expect(JSON.stringify(ant)).not.toMatch(/weight|Key/)
})

it('shows a friend who paused as away', async () => {
  const { deon, sharing } = await setup()
  sharing.isOn = false
  expect(await deon.read()).toMatchObject([{ state: 'away', card: { away: true } }])
})

it('shows a friend who cut the link as ended', async () => {
  const { ant, deon } = await setup()
  const [link] = await ant.friends.listLinks()
  await ant.friends.removeLink(link?.id ?? '')
  expect(await deon.read()).toEqual([{ id: 'friend-1', name: 'Ant', state: 'ended' }])
})

it('shows a friend whose app is down as offline, and breaks nothing', async () => {
  const { ant, deon } = await setup()
  ant.goDown()
  expect(await deon.read()).toEqual([{ id: 'friend-1', name: 'Ant', state: 'offline' }])
})

it.each([
  ['an error', { status: 500 }],
  ['a redirect', { status: 307 }],
  ['something that is no card', { status: 200, data: { hello: 1 } }],
])('shows %s as offline', async (_, reply) => {
  const { deon } = await setup()
  const read = readFriends({ ...deon, apps: { get: async () => reply, post: async () => reply } })
  expect(await read()).toMatchObject([{ state: 'offline' }])
})

it('never calls an address that is no longer safe', async () => {
  const { deon } = await setup()
  const calls: string[] = []
  await deon.friends.addLink({
    name: 'Odd',
    url: 'https://127.0.0.1/',
    theirKey: 'k',
    myKeyHash: 'h',
  })
  const get = async (url: string) => {
    calls.push(url)
    return { status: 500 }
  }
  await readFriends({ ...deon, apps: { get, post: get } })()
  expect(calls).toEqual(['https://ant.example.com/api/friends'])
})
