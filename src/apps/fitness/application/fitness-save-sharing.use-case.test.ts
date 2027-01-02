import { expect, it, vi } from 'vitest'
import { NOTHING_SHARED } from '../domain/fitness-friend-sharing.entity'
import { createMemoryFriends } from './fitness-friend.memory-repository'
import { getSharing, keepTimeZone, saveSharing } from './fitness-save-sharing.use-case'

const setup = () => {
  const memory = createMemoryFriends()
  const mine = memory.forPerson({ personId: 'p1', householdId: 'h1' })
  const theirs = memory.forPerson({ personId: 'p2', householdId: 'h1' })
  return { mine, theirs }
}

it('shares nothing until the person chooses, and only for them', async () => {
  const { mine, theirs } = setup()
  expect(await getSharing({ friends: mine })()).toEqual(NOTHING_SHARED)
  const chosen = { isPaused: false, items: ['protein', 'workouts'] }
  expect(await saveSharing({ friends: mine })(chosen)).toEqual({
    ok: true,
    value: { isPaused: false, items: ['workouts', 'protein'] },
  })
  expect((await getSharing({ friends: mine })()).items).toEqual(['workouts', 'protein'])
  expect(await getSharing({ friends: theirs })()).toEqual(NOTHING_SHARED)
})

it('refuses a switch it does not know', async () => {
  const { mine } = setup()
  const sent = { isPaused: false, items: ['weight'] }
  expect(await saveSharing({ friends: mine })(sent)).toEqual({ ok: false, error: 'invalid-input' })
  expect(await mine.loadSharing()).toBeNull()
})

it('keeps the time zone, writes only when it changes, and leaves the switches', async () => {
  const { mine } = setup()
  await saveSharing({ friends: mine })({ isPaused: true, items: ['fat'] })
  const save = vi.spyOn(mine, 'saveSharing')
  await keepTimeZone({ friends: mine })(null)
  await keepTimeZone({ friends: mine })('Asia/Singapore')
  expect(save).not.toHaveBeenCalled()
  await keepTimeZone({ friends: mine })('Asia/Tokyo')
  expect(await mine.loadSharing()).toEqual({
    isPaused: true,
    items: ['fat'],
    timeZone: 'Asia/Tokyo',
  })
})
