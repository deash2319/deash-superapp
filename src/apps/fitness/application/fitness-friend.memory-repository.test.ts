import { expect, it } from 'vitest'
import { createMemoryFriends } from './fitness-friend.memory-repository'

const ME = { personId: 'p1', householdId: 'h1' }
const PARTNER = { personId: 'p2', householdId: 'h1' }
const LINK = { name: 'Ant', url: 'https://ant.example.com', theirKey: 'k', myKeyHash: 'hash' }

it('keeps each person’s friends to themselves', async () => {
  const memory = createMemoryFriends()
  await memory.forPerson(ME).addLink(LINK)
  expect(await memory.forPerson(ME).listLinks()).toEqual([
    { id: 'friend-1', name: 'Ant', url: 'https://ant.example.com', theirKey: 'k' },
  ])
  expect(await memory.forPerson(PARTNER).listLinks()).toEqual([])
  await memory.forPerson(PARTNER).removeLink('friend-1')
  expect(await memory.forPerson(ME).listLinks()).toHaveLength(1)
})

it('removes softly and wipes the keys', async () => {
  const memory = createMemoryFriends()
  await memory.forPerson(ME).addLink(LINK)
  const opened = await memory.door.findByKeyHash('hash')
  expect(opened).toEqual({ ...ME, linkId: 'friend-1' })
  await memory.door.closeLink(opened ?? { ...ME, linkId: '' })
  expect(await memory.door.findByKeyHash('hash')).toBeNull()
  expect(memory.rows.links).toMatchObject([{ isDeleted: true, theirKey: null, myKeyHash: null }])
})

it('takes an invite once, and never an old one', async () => {
  const memory = createMemoryFriends({ now: () => new Date('2027-01-02') })
  const mine = memory.forPerson(ME)
  await mine.saveInvite({ codeHash: 'good', expiresAt: new Date('2027-01-03') })
  await mine.saveInvite({ codeHash: 'old', expiresAt: new Date('2027-01-01') })
  expect(await memory.door.acceptInvite('old', LINK)).toBeNull()
  expect(await memory.door.acceptInvite('good', LINK)).toEqual(ME)
  expect(await memory.door.acceptInvite('good', LINK)).toBeNull()
  expect(await mine.listLinks()).toHaveLength(1)
})

it('reads what someone shares for the door', async () => {
  const memory = createMemoryFriends()
  expect(await memory.door.loadSharing(ME)).toBeNull()
  await memory.forPerson(ME).saveSharing({ items: ['fat'] })
  expect(await memory.door.loadSharing(ME)).toEqual({
    isPaused: false,
    items: ['fat'],
    timeZone: 'Asia/Singapore',
  })
})
