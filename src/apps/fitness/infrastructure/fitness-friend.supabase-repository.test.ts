import { expect, it, vi } from 'vitest'
import {
  createSupabaseFriendDoor,
  createSupabaseFriends,
} from './fitness-friend.supabase-repository'
import type { FitnessSupabase } from './fitness-rows.supabase-repository'

type Answer = { data?: unknown; error?: { message?: string; code?: string } | null }

/** Answers each query in turn, and keeps what was asked. */
const setup = (...answers: Answer[]) => {
  const next = async () => ({ data: null, error: null, ...answers.shift() })
  const query = {
    select: vi.fn(() => query),
    insert: vi.fn(next),
    update: vi.fn(() => query),
    eq: vi.fn(() => query),
    order: vi.fn(next),
    maybeSingle: vi.fn(next),
    then: (resolve: (value: unknown) => unknown) => next().then(resolve),
  }
  const from = vi.fn(() => query)
  const rpc = vi.fn(next)
  const client = { schema: () => ({ from, rpc }) } as unknown as FitnessSupabase
  const now = () => new Date('2027-01-02T00:00:00Z')
  return {
    query,
    from,
    rpc,
    friends: createSupabaseFriends(client, { householdId: 'h1', userId: 'p1', now }),
    door: createSupabaseFriendDoor(client, now),
  }
}
const REMOVED = { is_deleted: true, their_key: null, my_key_hash: null }
const SHARING = {
  id: 's1',
  is_paused: false,
  time_zone: 'Asia/Singapore',
  shows_workouts: true,
  shows_calories: false,
  shows_protein: true,
  shows_carbs: false,
  shows_fat: false,
  shows_progress: false,
}
const LINK = { name: 'Ant', url: 'https://ant.example.com', theirKey: 'k', myKeyHash: 'hash' }

it('lists only my live friends', async () => {
  const { friends, query } = setup({
    data: [{ id: 'l1', name: 'Ant', url: 'https://ant.example.com', their_key: 'k' }],
  })
  expect(await friends.listLinks()).toEqual([
    { id: 'l1', name: 'Ant', url: 'https://ant.example.com', theirKey: 'k' },
  ])
  expect(query.eq).toHaveBeenCalledWith('owner_id', 'p1')
  expect(query.eq).toHaveBeenCalledWith('is_deleted', false)
})

it('adds a friend and an invite with hashes only', async () => {
  const { friends, query } = setup()
  await friends.addLink(LINK)
  expect(query.insert).toHaveBeenCalledWith({
    household_id: 'h1',
    name: 'Ant',
    url: 'https://ant.example.com',
    their_key: 'k',
    my_key_hash: 'hash',
  })
  await friends.saveInvite({ codeHash: 'c', expiresAt: new Date('2027-01-09T00:00:00Z') })
  expect(query.insert).toHaveBeenLastCalledWith({
    household_id: 'h1',
    code_hash: 'c',
    expires_at: '2027-01-09T00:00:00.000Z',
  })
})

it('removes softly and wipes both keys, whoever ends it', async () => {
  const { friends, door, query } = setup()
  await friends.removeLink('l1')
  expect(query.update).toHaveBeenCalledWith(
    expect.objectContaining({ ...REMOVED, deleted_by: 'p1' }),
  )
  await door.closeLink({ linkId: 'l1', personId: 'p1', householdId: 'h1' })
  expect(query.update).toHaveBeenLastCalledWith(
    expect.objectContaining({ ...REMOVED, deleted_by: null }),
  )
  expect(query.eq).toHaveBeenCalledWith('id', 'l1')
})

it('reads the switches, and nothing for someone who never chose', async () => {
  const { friends, door } = setup({ data: SHARING }, {}, { data: SHARING }, {})
  const shared = { isPaused: false, items: ['workouts', 'protein'], timeZone: 'Asia/Singapore' }
  const owner = { personId: 'p1', householdId: 'h1' }
  expect(await friends.loadSharing()).toEqual(shared)
  expect(await friends.loadSharing()).toBeNull()
  expect(await door.loadSharing(owner)).toEqual(shared)
  expect(await door.loadSharing(owner)).toBeNull()
})

it('changes only the columns it is given', async () => {
  const { friends, query } = setup({ data: SHARING })
  await friends.saveSharing({ timeZone: 'Asia/Tokyo' })
  expect(query.update).toHaveBeenCalledWith({ time_zone: 'Asia/Tokyo' })
})

it('saves the first choice as a new row, and survives two at once', async () => {
  const first = setup({})
  await first.friends.saveSharing({ isPaused: true, items: ['fat'] })
  expect(first.query.insert).toHaveBeenCalledWith({
    household_id: 'h1',
    is_paused: true,
    shows_workouts: false,
    shows_calories: false,
    shows_protein: false,
    shows_carbs: false,
    shows_fat: true,
    shows_progress: false,
  })
  const raced = setup({}, { error: { code: '23505' } }, { data: SHARING })
  await raced.friends.saveSharing({ isPaused: true })
  expect(raced.query.update).toHaveBeenCalledWith({ is_paused: true })
  const broken = setup({}, { error: { message: 'down' } })
  await expect(broken.friends.saveSharing({ isPaused: true })).rejects.toThrow(/sharing.*down/)
})

it('finds whose card a key opens', async () => {
  const { door, query } = setup({ data: { id: 'l1', owner_id: 'p1', household_id: 'h1' } }, {})
  expect(await door.findByKeyHash('hash')).toEqual({
    linkId: 'l1',
    personId: 'p1',
    householdId: 'h1',
  })
  expect(query.eq).toHaveBeenCalledWith('my_key_hash', 'hash')
  expect(query.eq).toHaveBeenCalledWith('is_deleted', false)
  expect(await door.findByKeyHash('other')).toBeNull()
})

it('accepts an invite in one call to the database', async () => {
  const { door, rpc } = setup({ data: [{ owner_id: 'p1', household_id: 'h1' }] }, { data: [] })
  expect(await door.acceptInvite('code', LINK)).toEqual({ personId: 'p1', householdId: 'h1' })
  expect(rpc).toHaveBeenCalledWith('accept_friend_invite', {
    p_code_hash: 'code',
    p_name: 'Ant',
    p_url: 'https://ant.example.com',
    p_their_key: 'k',
    p_my_key_hash: 'hash',
  })
  expect(await door.acceptInvite('used', LINK)).toBeNull()
})

it('says what failed without the row it failed on', async () => {
  const error = { message: 'down' }
  await expect(setup({ error }).friends.listLinks()).rejects.toThrow('list failed: down')
  await expect(setup({ error }).friends.addLink(LINK)).rejects.toThrow('add failed: down')
  await expect(setup({ error }).friends.removeLink('l1')).rejects.toThrow('remove failed')
  await expect(
    setup({ error }).friends.saveInvite({ codeHash: 'c', expiresAt: new Date() }),
  ).rejects.toThrow('invite failed')
  await expect(setup({ error }).door.findByKeyHash('h')).rejects.toThrow('find by key failed')
  await expect(setup({ error }).door.acceptInvite('c', LINK)).rejects.toThrow('accept invite')
  await expect(
    setup({ error }).door.closeLink({ linkId: 'l1', personId: 'p1', householdId: 'h1' }),
  ).rejects.toThrow('close failed')
})
