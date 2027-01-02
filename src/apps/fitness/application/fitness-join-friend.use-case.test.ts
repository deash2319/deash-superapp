import { expect, it, vi } from 'vitest'
import { createFriendWorld } from './fitness-friend-test-apps'
import { joinFriend } from './fitness-join-friend.use-case'

const setup = () => {
  const world = createFriendWorld()
  const ant = world.open('Ant', () => ({ numbers: { protein_g: 103 } }))
  const deon = world.open('Deon', () => ({ numbers: { kcal: 2050 } }))
  return { world, ant, deon }
}

it('connects both people with one paste, even inside a chat message', async () => {
  const { ant, deon } = setup()
  expect(await deon.join(`Add me: ${await ant.invite()} see you`)).toEqual({
    ok: true,
    value: { name: 'Ant' },
  })
  expect(await ant.read()).toMatchObject([{ name: 'Deon', state: 'ok' }])
  expect(await deon.read()).toMatchObject([{ name: 'Ant', state: 'ok' }])
})

it('keeps only the link, never the other key’s own text or a card', async () => {
  const { ant, deon } = setup()
  await deon.join(await ant.invite())
  const [mine] = ant.memory.rows.links
  const [theirs] = deon.memory.rows.links
  // Each keeps the key that opens the other's card, and only the hash of its own.
  expect(JSON.stringify(ant.memory.rows)).not.toContain(theirs?.theirKey)
  expect(JSON.stringify(deon.memory.rows)).not.toContain(mine?.theirKey)
  expect(JSON.stringify(deon.memory.rows)).not.toContain('protein')
})

it('uses an invite once', async () => {
  const { ant, deon } = setup()
  const invite = await ant.invite()
  await deon.join(invite)
  expect(await deon.join(invite)).toEqual({ ok: false, error: 'invite-used' })
})

it('refuses its own invite and anything that is none', async () => {
  const { ant } = setup()
  expect(await ant.join(await ant.invite())).toEqual({ ok: false, error: 'same-app' })
  expect(await ant.join('hello')).toEqual({ ok: false, error: 'not-an-invite' })
  const local = `https://localhost/api#${'a'.repeat(43)}`
  expect(await ant.join(local)).toEqual({ ok: false, error: 'not-an-invite' })
})

it('says their app did not answer when it is down or answers oddly', async () => {
  const { ant, deon } = setup()
  const invite = await ant.invite()
  ant.goDown()
  expect(await deon.join(invite)).toEqual({ ok: false, error: 'no-answer' })
  const odd = { get: vi.fn(), post: async () => ({ status: 200, data: { fc: 1, key: 'x' } }) }
  const join = joinFriend({ ...deon, apps: odd, name: 'Deon', newSecret: () => 'b'.repeat(43) })
  expect(await join(invite)).toEqual({ ok: false, error: 'no-answer' })
})

it('never leaves them half connected when saving fails here', async () => {
  const { world, ant, deon } = setup()
  const failing = { ...deon.friends, addLink: async () => Promise.reject(new Error('full')) }
  const join = joinFriend({
    ...deon,
    friends: failing,
    apps: world.apps,
    name: 'Deon',
    newSecret: () => 'c'.repeat(43),
  })
  await expect(join(await ant.invite())).rejects.toThrow('full')
  expect(await ant.friends.listLinks()).toEqual([])
})
