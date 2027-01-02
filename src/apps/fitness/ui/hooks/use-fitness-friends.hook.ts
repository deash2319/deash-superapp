import { useCallback, useEffect, useState } from 'react'
import { z } from 'zod'
import { useRefreshOnReturn } from '@/lib/ui/use-refresh-on-return.hook'
import { cleanCard } from '../../domain/fitness-friend-card.entity'
import type { Friend, FriendToday } from '../../domain/fitness-friend-link.entity'
import { isStillKept, type KeptCard } from '../../domain/fitness-friend-view.entity'
import type { FriendsApp } from '../../server/fitness-friend.client'
import { readNow } from './use-fitness-now.hook'

/**
 * Where each friend's last card is kept, on this device only, by whose page it is: two people can
 * use one laptop, and friends belong to one of them.
 */
export const keptCardsKey = (viewerId: string) => `fitness-friend-cards/${viewerId}`

const keptSchema = z.record(
  z.string(),
  z.object({ readAt: z.number(), card: z.unknown().transform(cleanCard) }),
)

type Kept = Record<string, KeptCard>

const readKept = (key: string, now: number): Kept => {
  try {
    const kept = keptSchema.parse(JSON.parse(localStorage.getItem(key) ?? '{}'))
    return Object.fromEntries(Object.entries(kept).filter(([, one]) => isStillKept(one, now)))
  } catch {
    return {}
  }
}

const writeKept = (key: string, kept: Kept) => {
  try {
    if (Object.keys(kept).length === 0) localStorage.removeItem(key)
    else localStorage.setItem(key, JSON.stringify(kept))
  } catch {
    // Private browsing or full storage: the page then opens without last time's cards.
  }
}

/** A friend on the page: how they came back, and the newest card there is to show. */
export type ShownFriend = Friend & {
  state: FriendToday['state'] | 'asking'
  kept: KeptCard | null
}

/** Cards to remember after a read: an offline friend's stays, a paused or ended one's goes. */
const keptAfter = (read: readonly FriendToday[], before: Kept, now: number): Kept =>
  Object.fromEntries(
    read.flatMap((friend) => {
      if (friend.state === 'ok') return [[friend.id, { card: friend.card, readAt: now }]]
      const last = before[friend.id]
      return friend.state === 'offline' && last && isStillKept(last, now) ? [[friend.id, last]] : []
    }),
  )

/**
 * Friends and their days: last time's cards at once, then today's from their apps. Reads again on
 * Refresh and on coming back to the page; nothing runs in the background.
 */
export const useFriends = (app: FriendsApp, viewerId: string, start: readonly Friend[]) => {
  const key = keptCardsKey(viewerId)
  const [friends, setFriends] = useState<ShownFriend[]>(() => {
    const kept = readKept(key, readNow().getTime())
    return start.map(({ id, name }) => ({
      id,
      name,
      state: 'asking',
      kept: kept[id] ?? null,
    }))
  })
  const [isReading, setIsReading] = useState(start.length > 0)
  const [hasFailed, setHasFailed] = useState(false)

  const read = useCallback(async () => {
    const answer = await app.read()
    return answer.ok ? answer.value : null
  }, [app])
  const show = useCallback(
    (latest: FriendToday[]) => {
      const now = readNow().getTime()
      const kept = keptAfter(latest, readKept(key, now), now)
      writeKept(key, kept)
      setFriends(latest.map(({ id, name, state }) => ({ id, name, state, kept: kept[id] ?? null })))
    },
    [key],
  )
  const { track, readAgain } = useRefreshOnReturn({ read, show })

  const refresh = useCallback(async () => {
    setIsReading(true)
    setHasFailed(!(await readAgain()))
    setIsReading(false)
  }, [readAgain])

  useEffect(() => {
    // Nobody to ask yet, so there is nothing to wait for.
    if (start.length === 0) return
    let isCurrent = true
    void readAgain().then((isShown) => {
      if (!isCurrent) return
      setHasFailed(!isShown)
      setIsReading(false)
    })
    return () => {
      isCurrent = false
    }
  }, [readAgain, start.length])

  /** Takes a friend off the page and ends the link; false, with them back, when it failed. */
  const remove = useCallback(
    async (id: string) => {
      const ended = await track(() => app.remove(id)).catch(() => null)
      if (!ended?.ok) return false
      setFriends((current) => current.filter((friend) => friend.id !== id))
      const kept = Object.entries(readKept(key, readNow().getTime()))
      writeKept(key, Object.fromEntries(kept.filter(([friendId]) => friendId !== id)))
      return true
    },
    [app, key, track],
  )

  return { friends, isReading, hasFailed, refresh, remove }
}
