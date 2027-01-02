import type { FriendLink, FriendOwner } from '../domain/fitness-friend-link.entity'
import { NOTHING_SHARED } from '../domain/fitness-friend-sharing.entity'
import type {
  FriendDoorRepository,
  FriendRepository,
  NewFriendLink,
  SavedSharing,
} from './fitness-friend.repository'

type LinkRow = FriendOwner & {
  id: string
  name: string
  url: string
  theirKey: string | null
  myKeyHash: string | null
  isDeleted: boolean
}
type InviteRow = FriendOwner & { codeHash: string; expiresAt: Date; isDeleted: boolean }

const DEFAULT_TIME_ZONE = 'Asia/Singapore'

/**
 * Friends held in memory, for tests and sample data: one app's tables, with a view for each
 * person (`forPerson`) and the one a friend's app gets (`door`).
 */
export const createMemoryFriends = ({ now = () => new Date() } = {}) => {
  const links: LinkRow[] = []
  const invites: InviteRow[] = []
  const sharing = new Map<string, SavedSharing>()
  let count = 0

  const isLive = (row: LinkRow): row is LinkRow & { theirKey: string } =>
    !row.isDeleted && row.theirKey !== null
  const add = (owner: FriendOwner, link: NewFriendLink) => {
    count += 1
    const { personId, householdId } = owner
    links.push({ ...link, personId, householdId, id: `friend-${count}`, isDeleted: false })
  }
  const wipe = (row: LinkRow | undefined) => {
    if (row) Object.assign(row, { isDeleted: true, theirKey: null, myKeyHash: null })
  }

  const forPerson = (owner: FriendOwner): FriendRepository => {
    const isMine = (row: FriendOwner) => row.personId === owner.personId
    return {
      listLinks: async () =>
        links
          .filter(isMine)
          .filter(isLive)
          .map(({ id, name, url, theirKey }): FriendLink => ({ id, name, url, theirKey })),
      addLink: async (link) => add(owner, link),
      removeLink: async (id) => wipe(links.find((row) => isMine(row) && row.id === id)),
      saveInvite: async (invite) => {
        invites.push({ ...owner, ...invite, isDeleted: false })
      },
      loadSharing: async () => sharing.get(owner.personId) ?? null,
      saveSharing: async (change) => {
        const before = sharing.get(owner.personId) ?? {
          ...NOTHING_SHARED,
          timeZone: DEFAULT_TIME_ZONE,
        }
        sharing.set(owner.personId, { ...before, ...change })
      },
    }
  }

  const door: FriendDoorRepository = {
    findByKeyHash: async (hash) => {
      const row = links.filter(isLive).find((each) => each.myKeyHash === hash)
      return row ? { linkId: row.id, personId: row.personId, householdId: row.householdId } : null
    },
    acceptInvite: async (codeHash, link) => {
      const invite = invites.find(
        (each) => each.codeHash === codeHash && !each.isDeleted && each.expiresAt > now(),
      )
      if (!invite) return null
      invite.isDeleted = true
      add(invite, link)
      return { personId: invite.personId, householdId: invite.householdId }
    },
    closeLink: async ({ linkId }) => wipe(links.find((row) => row.id === linkId)),
    loadSharing: async ({ personId }) => sharing.get(personId) ?? null,
  }

  return { forPerson, door, rows: { links, invites } }
}
