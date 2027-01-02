import { expect, it } from 'vitest'
import { createFriendWorld } from './fitness-friend-test-apps'

const setup = async () => {
  const world = createFriendWorld()
  const ant = world.open('Ant', () => ({ numbers: { kcal: 1 }, note: 'private' }))
  const deon = world.open('Deon', () => ({}))
  await deon.join(await ant.invite())
  const [link] = await deon.friends.listLinks()
  return { ant, deon, key: link?.theirKey ?? '' }
}
const SECRET = 'x'.repeat(43)
const connect = { fc: 1, do: 'connect', invite: SECRET, key: SECRET, url: 'https://a.com/f' }

it('opens the card for the right key only', async () => {
  const { ant, key } = await setup()
  const answer = await ant.door.show(key)
  expect(answer).toMatchObject({ status: 200, body: { numbers: { kcal: 1 } } })
  expect(JSON.stringify(answer)).not.toContain('private')
  for (const wrong of [null, '', 'short', SECRET]) {
    expect(await ant.door.show(wrong)).toEqual({ status: 401, body: { error: 'no such link' } })
  }
})

it('refuses an invite nobody made', async () => {
  const { ant } = await setup()
  expect((await ant.door.hear(connect, null)).status).toBe(410)
})

it.each([
  ['no message', null],
  ['another version', { ...connect, fc: 2 }],
  ['something else to do', { ...connect, do: 'wave' }],
  ['a short key', { ...connect, key: 'k' }],
  ['a private address', { ...connect, url: 'https://10.0.0.1/' }],
])('refuses %s and uses no invite', async (_, message) => {
  const { ant } = await setup()
  const invite = (await ant.invite()).split('#')[1]
  const sent = message && message.invite ? { ...message, invite } : message
  expect(await ant.door.hear(sent, null)).toEqual({ status: 400, body: { error: 'bad request' } })
  expect(ant.memory.rows.invites.at(-1)?.isDeleted).toBe(false)
})

it('lets a friend say goodbye, and tells a wrong key nothing', async () => {
  const { ant, key } = await setup()
  expect(await ant.door.hear({ fc: 1, do: 'bye' }, SECRET)).toEqual({
    status: 200,
    body: { fc: 1 },
  })
  expect(await ant.friends.listLinks()).toHaveLength(1)
  await ant.door.hear({ fc: 1, do: 'bye' }, key)
  expect(await ant.friends.listLinks()).toEqual([])
  expect((await ant.door.show(key)).status).toBe(401)
})
