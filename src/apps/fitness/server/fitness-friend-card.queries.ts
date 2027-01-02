import 'server-only'
import type { Viewer } from '@/lib/auth/viewer'
import { shellManifest } from '@/lib/shell-manifest'
import { wallClockIn } from '@/lib/time-zone/wall-clock'
import type { SavedSharing } from '../application/fitness-friend.repository'
import type { FriendCard } from '../domain/fitness-friend-card.entity'
import type { FriendOwner } from '../domain/fitness-friend-link.entity'
import { sessionsOn } from '../domain/fitness-friend-sessions.entity'
import {
  firstName,
  NOTHING_SHARED,
  ownCard,
  sharesFood,
  sharesWorkouts,
  type FriendFoodDay,
} from '../domain/fitness-friend-sharing.entity'
import {
  findPersonName,
  listTrainingSince,
} from '../infrastructure/fitness-friend-day.supabase-repository'

const DAY_MS = 86_400_000

/**
 * Where the day's food comes from. Fitness does not know Macros, so whoever puts the two together
 * (`src/apps/friend-card.ts`) passes this in.
 */
export type LoadFriendFood = (
  ask: FriendOwner & { client: Viewer['client']; day: string; timeZone: string },
) => Promise<FriendFoodDay>

type CardFor = {
  client: Viewer['client']
  owner: FriendOwner
  /** Null for someone who never chose: the card then holds their name and nothing else. */
  sharing: SavedSharing | null
  loadFood: LoadFriendFood
  now?: Date
}

const DEFAULT_TIME_ZONE = 'Asia/Singapore'

/**
 * Someone's card for today, as friends see it. What is switched off is not even read. The same
 * function makes the preview in the app and the answer to a friend's app, so they cannot differ.
 */
export const loadOwnCard = async ({
  client,
  owner,
  sharing: saved,
  loadFood,
  now = new Date(),
}: CardFor): Promise<FriendCard> => {
  const sharing = saved ?? NOTHING_SHARED
  const timeZone = saved?.timeZone ?? DEFAULT_TIME_ZONE
  const dayOf = (instant: Date) => wallClockIn(timeZone, instant).slice(0, 10)
  const day = dayOf(now)
  const [name, training, food] = await Promise.all([
    findPersonName(client, owner.personId),
    // Two days back covers today in every time zone.
    sharesWorkouts(sharing)
      ? listTrainingSince(client, owner, new Date(now.getTime() - 2 * DAY_MS))
      : null,
    sharesFood(sharing) ? loadFood({ ...owner, client, day, timeZone }) : null,
  ])
  return ownCard(
    {
      name: firstName(name),
      app: shellManifest.name,
      day,
      hour: Number(wallClockIn(timeZone, now).slice(11, 13)),
      sessions: training ? sessionsOn(training, day, dayOf) : [],
      food,
    },
    sharing,
  )
}
