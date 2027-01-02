import { expect, it } from 'vitest'
import { readInvite } from '../domain/fitness-friend-link.entity'
import { createFriendWorld } from './fitness-friend-test-apps'

it('makes a link that works for 7 days and keeps only the hash of its code', async () => {
  const world = createFriendWorld()
  const ant = world.open('Ant', () => ({}))
  const deon = world.open('Deon', () => ({}))
  const late = await ant.invite()
  const invite = await ant.invite()
  expect(readInvite(invite)?.address).toBe(ant.url)
  expect(JSON.stringify(ant.memory.rows.invites)).not.toContain(readInvite(invite)?.code)

  ant.clock.now = new Date('2027-01-09T11:59:00Z')
  expect((await deon.join(invite)).ok).toBe(true)
  ant.clock.now = new Date('2027-01-09T12:01:00Z')
  expect(await deon.join(late)).toEqual({ ok: false, error: 'invite-used' })
})
