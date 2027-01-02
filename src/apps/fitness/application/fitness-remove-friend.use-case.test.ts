import { expect, it } from 'vitest'
import { createFriendWorld } from './fitness-friend-test-apps'

const setup = async () => {
  const world = createFriendWorld()
  const ant = world.open('Ant', () => ({}))
  const deon = world.open('Deon', () => ({}))
  await deon.join(await ant.invite())
  return { world, ant, deon }
}

it('removes both sides, keeping the row without its keys', async () => {
  const { ant, deon } = await setup()
  await ant.remove('friend-1')
  expect(await ant.read()).toEqual([])
  expect(await deon.read()).toEqual([])
  expect(ant.memory.rows.links).toMatchObject([
    { name: 'Deon', isDeleted: true, theirKey: null, myKeyHash: null },
  ])
})

it('ends at once here even when their app is down', async () => {
  const { ant, deon } = await setup()
  ant.goDown()
  await deon.remove('friend-1')
  expect(await deon.read()).toEqual([])
  const [hers] = await ant.friends.listLinks()
  expect((await deon.door.show(hers?.theirKey ?? null)).status).toBe(401)
})

it('does nothing for a friend who is not mine', async () => {
  const { world, ant } = await setup()
  const before = world.sent.length
  await ant.remove('friend-9')
  expect(world.sent).toHaveLength(before)
  expect(await ant.read()).toHaveLength(1)
})
