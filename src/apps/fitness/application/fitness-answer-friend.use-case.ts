import { cleanCard, friendName, type FriendCard } from '../domain/fitness-friend-card.entity'
import {
  connectSchema,
  isFriendSecret,
  safeFriendUrl,
  type FriendOwner,
} from '../domain/fitness-friend-link.entity'
import { hashFriendSecret } from './fitness-friend-secret'
import type { FriendDoorRepository } from './fitness-friend.repository'
import type { CardOf } from './fitness-friend.ports'

export type DoorDeps = {
  door: FriendDoorRepository
  cardOf: CardOf
  nameOf: (owner: FriendOwner) => Promise<string>
  newSecret: () => string
  /** Tests only: both apps are on this computer. */
  allowLocal?: boolean
}

/** The agreed answers; a friend's app goes by the status. */
export type DoorAnswer =
  | { status: 200; body: FriendCard | { fc: 1; name?: string; key?: string } }
  | { status: 400 | 401 | 410; body: { error: string } }

const openLink = async (door: FriendDoorRepository, key: string | null) =>
  isFriendSecret(key) ? door.findByKeyHash(await hashFriendSecret(key)) : null

/** A friend's app asks how today is going. Without a key that opens a link, nothing is said. */
export const showCard =
  ({ door, cardOf }: Pick<DoorDeps, 'door' | 'cardOf'>) =>
  async (key: string | null): Promise<DoorAnswer> => {
    const link = await openLink(door, key)
    if (!link) return { status: 401, body: { error: 'no such link' } }
    const { personId, householdId } = link
    return { status: 200, body: cleanCard(await cardOf({ personId, householdId })) }
  }

const isGoodbye = (message: unknown) =>
  typeof message === 'object' && message !== null && 'do' in message && message.do === 'bye'

/** A friend's app uses an invite, or says goodbye. */
export const hearFriend =
  ({ door, nameOf, newSecret, allowLocal }: Omit<DoorDeps, 'cardOf'>) =>
  async (message: unknown, key: string | null): Promise<DoorAnswer> => {
    if (isGoodbye(message)) {
      const link = await openLink(door, key)
      if (link) await door.closeLink(link)
      // The same answer either way: a wrong key learns nothing.
      return { status: 200, body: { fc: 1 } }
    }
    const connect = connectSchema.safeParse(message)
    const url = connect.success ? safeFriendUrl(connect.data.url, allowLocal) : null
    if (!connect.success || !url) return { status: 400, body: { error: 'bad request' } }

    const mine = newSecret()
    const owner = await door.acceptInvite(await hashFriendSecret(connect.data.invite), {
      name: friendName(connect.data.name),
      url,
      theirKey: connect.data.key,
      myKeyHash: await hashFriendSecret(mine),
    })
    if (!owner) return { status: 410, body: { error: 'invite used or expired' } }
    return { status: 200, body: { fc: 1, name: friendName(await nameOf(owner)), key: mine } }
  }
