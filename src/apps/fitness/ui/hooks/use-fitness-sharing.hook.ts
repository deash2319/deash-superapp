import { useCallback, useState } from 'react'
import { toast } from '@/lib/ui/toast'
import { useOneAtATime } from '@/lib/ui/use-one-at-a-time.hook'
import type { FriendCard } from '../../domain/fitness-friend-card.entity'
import type { FriendSharing, SharedItem } from '../../domain/fitness-friend-sharing.entity'
import type { FriendsApp } from '../../server/fitness-friend.client'

/** `undefined` while it is being made, null when it could not be. */
export type CardPreview = FriendCard | null | undefined

/** What friends see of me: the switches, and my own card as it is right now. */
export const useSharing = (app: FriendsApp, start: FriendSharing) => {
  const [sharing, setSharing] = useState(start)
  const [preview, setPreview] = useState<CardPreview>(undefined)
  const { isBusy, once } = useOneAtATime()

  /** Makes the preview afresh, so it is never older than the switches. */
  const loadPreview = useCallback(async () => {
    setPreview(undefined)
    setPreview(await app.preview().catch(() => null))
  }, [app])

  const save = (next: FriendSharing) =>
    once(async () => {
      const before = sharing
      setSharing(next)
      const saved = await app.saveSharing(next).catch(() => null)
      if (saved?.ok) return
      setSharing(before)
      toast.error('That was not saved, so friends still see what they saw. Try again.')
    })

  const setItem = (item: SharedItem, isOn: boolean) =>
    save({
      ...sharing,
      items: isOn ? [...sharing.items, item] : sharing.items.filter((each) => each !== item),
    })
  const setPaused = (isPaused: boolean) => save({ ...sharing, isPaused })

  return { sharing, isBusy, setItem, setPaused, preview, loadPreview }
}

export type Sharing = ReturnType<typeof useSharing>
