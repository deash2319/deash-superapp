import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { KEEP_MS } from '../../domain/fitness-friend-view.entity'
import { createTestFriendsApp, okFriend, sampleCard } from '../fitness-friend-test-app'
import { keptCardsKey, useFriends } from './use-fitness-friends.hook'
import * as clock from './use-fitness-now.hook'

const NOW = new Date('2027-01-02T13:00:00Z')
const ANT = { id: 'f1', name: 'Ant' }
const KEY = keptCardsKey('me')
const keep = (readAt: number, key = KEY) =>
  localStorage.setItem(key, JSON.stringify({ f1: { card: sampleCard(), readAt } }))
const kept = () => JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, unknown>

beforeEach(() => {
  localStorage.clear()
  vi.spyOn(clock, 'readNow').mockReturnValue(NOW)
})
afterEach(() => vi.restoreAllMocks())

const open = (app = createTestFriendsApp(), start = [ANT]) =>
  renderHook(() => useFriends(app, 'me', start))

it('opens on last time’s card, then shows today’s and remembers it', async () => {
  keep(NOW.getTime() - 60_000)
  const { result } = open()
  expect(result.current.friends).toMatchObject([
    { state: 'asking', kept: { readAt: NOW.getTime() - 60_000 } },
  ])
  expect(result.current.isReading).toBe(true)
  await waitFor(() => expect(result.current.isReading).toBe(false))
  expect(result.current.friends).toMatchObject([{ state: 'ok', kept: { readAt: NOW.getTime() } }])
  expect(kept()).toMatchObject({ f1: { readAt: NOW.getTime() } })
})

it('forgets a card after two days, and never shows another person’s', async () => {
  keep(NOW.getTime() - KEEP_MS)
  keep(NOW.getTime(), keptCardsKey('partner'))
  const { result } = open()
  expect(result.current.friends[0]?.kept).toBeNull()
  await waitFor(() => expect(result.current.isReading).toBe(false))
})

it('keeps the last card of a friend whose app is down, with its age', async () => {
  const readAt = NOW.getTime() - 3_600_000
  keep(readAt)
  const read = async () => ({
    ok: true as const,
    value: [{ ...ANT, state: 'offline' as const }],
  })
  const { result } = open(createTestFriendsApp({ read }))
  await waitFor(() => expect(result.current.friends[0]?.state).toBe('offline'))
  expect(result.current.friends[0]?.kept?.readAt).toBe(readAt)
  expect(kept()).toHaveProperty('f1')
})

it.each(['away', 'ended'] as const)('forgets the card of a friend who is %s', async (state) => {
  keep(NOW.getTime())
  const friend =
    state === 'away'
      ? { ...ANT, state, card: { fc: 1 as const, name: 'Ant', app: '', away: true as const } }
      : { ...ANT, state }
  const { result } = open(
    createTestFriendsApp({ read: async () => ({ ok: true as const, value: [friend] }) }),
  )
  await waitFor(() => expect(result.current.friends[0]?.state).toBe(state))
  expect(result.current.friends[0]?.kept).toBeNull()
  expect(localStorage.getItem(KEY)).toBeNull()
})

it('says when it could not refresh, and keeps what is on the screen', async () => {
  keep(NOW.getTime())
  const app = createTestFriendsApp({ read: () => Promise.reject(new TypeError('offline')) })
  const { result } = open(app)
  await waitFor(() => expect(result.current.hasFailed).toBe(true))
  expect(result.current.friends).toHaveLength(1)
  expect(result.current.friends[0]?.kept).not.toBeNull()
})

it('asks nobody when there are no friends, until told to', async () => {
  const app = createTestFriendsApp()
  const { result } = open(app, [])
  expect(result.current.isReading).toBe(false)
  expect(app.read).not.toHaveBeenCalled()
  await act(() => result.current.refresh())
  expect(result.current.friends).toMatchObject([{ name: 'Ant', state: 'ok' }])
})

it('removes a friend and their card, and keeps them when it failed', async () => {
  const two = [okFriend(), okFriend(sampleCard({ name: 'Bee' }), 'f2')]
  const remove = vi
    .fn()
    .mockRejectedValueOnce(new TypeError('offline'))
    .mockResolvedValue({ ok: true, value: null })
  const read = async () => ({ ok: true as const, value: two })
  const { result } = open(createTestFriendsApp({ read, remove }))
  await waitFor(() => expect(result.current.friends).toHaveLength(2))
  await act(async () => expect(await result.current.remove('f1')).toBe(false))
  expect(result.current.friends).toHaveLength(2)
  await act(async () => expect(await result.current.remove('f1')).toBe(true))
  expect(result.current.friends.map(({ name }) => name)).toEqual(['Bee'])
  expect(Object.keys(kept())).toEqual(['f2'])
})

it('survives a browser that keeps nothing, or kept something odd', async () => {
  localStorage.setItem(KEY, '{"f1":{"card":{"fc":9},"readAt":1}}')
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('full')
  })
  const { result } = open()
  await waitFor(() => expect(result.current.friends[0]?.state).toBe('ok'))
})
