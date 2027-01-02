'use client'

import { EllipsisIcon } from 'lucide-react'
import { Button } from '@/lib/ui/button'
import { Card } from '@/lib/ui/card'
import { toDayKey } from '../../domain/fitness-day.entity'
import { ageText, theirTime } from '../../domain/fitness-friend-view.entity'
import { useNow } from '../hooks/use-fitness-now.hook'
import type { ShownFriend } from '../hooks/use-fitness-friends.hook'
import { FriendDay } from './fitness-friend-day.component'

/** What to say when there is no fresh card, for each way a friend can come back. */
const words = ({ state, kept }: ShownFriend, age: string) => {
  if (state === 'away') return 'Not sharing right now.'
  if (state === 'ended') return 'No longer connected. They removed the link, or their app did.'
  if (state === 'offline') {
    return kept
      ? `Could not reach their app. This is from ${age}.`
      : 'Could not reach their app. Try again later.'
  }
  return state === 'asking' && !kept ? 'Asking their app…' : null
}

type FriendCardViewProps = { friend: ShownFriend; onOptions: () => void }

/** One friend: how their day is going, or why there is nothing to show. */
export const FriendCardView = ({ friend, onOptions }: FriendCardViewProps) => {
  const now = useNow()
  const { name, state, kept } = friend
  const age = kept ? ageText(kept.readAt, now.getTime()) : ''
  const note = words(friend, age)
  const card = kept && !kept.card.away ? kept.card : null
  const time = card && theirTime(card, toDayKey(now))

  return (
    <Card as="li" aria-label={name} className="flex flex-col gap-3 p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 flex-col">
          <h2 className="truncate type-heading">{name}</h2>
          {card && (
            <p className="type-caption">
              {[time, state !== 'offline' && `updated ${age}`].filter(Boolean).join(' · ')}
            </p>
          )}
        </div>
        {state === 'ended' ? (
          <Button variant="secondary" onClick={onOptions}>
            Remove
          </Button>
        ) : (
          <Button
            variant="ghost"
            size="icon"
            className="-mt-1.5 -mr-2"
            aria-label={`Options for ${name}`}
            onClick={onOptions}
          >
            <EllipsisIcon />
          </Button>
        )}
      </div>
      {note && <p className="text-muted-foreground">{note}</p>}
      {card && <FriendDay card={card} />}
    </Card>
  )
}
