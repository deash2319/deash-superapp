import type { FriendCard } from '../domain/fitness-friend-card.entity'
import { hearFriend, showCard, type DoorAnswer } from './fitness-answer-friend.use-case'
import { createMemoryFriends } from './fitness-friend.memory-repository'
import type { FriendApps } from './fitness-friend.ports'
import { newFriendSecret } from './fitness-friend-secret'
import { inviteFriend } from './fitness-invite-friend.use-case'
import { joinFriend } from './fitness-join-friend.use-case'
import { readFriends } from './fitness-read-friends.use-case'
import { removeFriend } from './fitness-remove-friend.use-case'

/** For tests: separate apps with separate tables that can only talk through each other's door. */
export const createFriendWorld = () => {
  type Door = { show: ReturnType<typeof showCard>; hear: ReturnType<typeof hearFriend> }
  const doors = new Map<string, Door>()
  const sent: { url: string; data: unknown }[] = []
  const doorAt = (url: string) => {
    const door = doors.get(url)
    if (!door) throw new Error('no app there')
    return door
  }
  // As over the wire: what arrives is a copy, and only a 200 has something to read.
  const over = ({ status, body }: DoorAnswer) =>
    status === 200 ? { status, data: JSON.parse(JSON.stringify(body)) as unknown } : { status }
  const apps: FriendApps = {
    get: async (url, key) => over(await doorAt(url).show(key)),
    post: async (url, data, key) => {
      sent.push({ url, data })
      return over(await doorAt(url).hear(data, key ?? null))
    },
  }

  const open = (name: string, card: () => object) => {
    const url = `https://${name.toLowerCase()}.example.com/api/friends`
    const clock = { now: new Date('2027-01-02T12:00:00Z') }
    const now = () => clock.now
    const memory = createMemoryFriends({ now })
    const me = { personId: `${name}-id`, householdId: `${name}-home` }
    const friends = memory.forPerson(me)
    const deps = { friends, apps, url, name, now, newSecret: newFriendSecret }
    doors.set(url, {
      show: showCard({
        door: memory.door,
        // Deliberately not cleaned here: the door has to do it.
        cardOf: async () => ({ fc: 1, name, ...card() }) as FriendCard,
      }),
      hear: hearFriend({
        door: memory.door,
        nameOf: async () => name,
        newSecret: newFriendSecret,
      }),
    })
    return {
      url,
      me,
      memory,
      friends,
      clock,
      door: doorAt(url),
      invite: inviteFriend(deps),
      join: joinFriend(deps),
      read: readFriends(deps),
      remove: removeFriend(deps),
      goDown: () => doors.delete(url),
    }
  }
  return { open, apps, sent }
}
