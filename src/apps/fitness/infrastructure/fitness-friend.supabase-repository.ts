import { z } from 'zod'
import type {
  FriendDoorRepository,
  FriendRepository,
  NewFriendLink,
  SavedSharing,
} from '../application/fitness-friend.repository'
import type { FriendOwner } from '../domain/fitness-friend-link.entity'
import { SHARED_ITEMS, type SharedItem } from '../domain/fitness-friend-sharing.entity'
import type { FitnessDbContext, FitnessSupabase } from './fitness-rows.supabase-repository'

const fail = (what: string, error: { message?: string; code?: string }) =>
  new Error(`fitness friends: ${what} failed: ${error.message || error.code || 'unknown error'}`)

/** Two saves at once can both find no row and both insert; the second hits the live unique index. */
const UNIQUE_VIOLATION = '23505'

const ITEM_COLUMNS = {
  workouts: 'shows_workouts',
  calories: 'shows_calories',
  protein: 'shows_protein',
  carbs: 'shows_carbs',
  fat: 'shows_fat',
  progress: 'shows_progress',
} as const satisfies Record<SharedItem, string>

const SHARING_COLUMNS = `id, is_paused, time_zone, ${Object.values(ITEM_COLUMNS).join(', ')}`

const sharingRowSchema = z.object({
  id: z.string(),
  is_paused: z.boolean(),
  time_zone: z.string(),
  shows_workouts: z.boolean(),
  shows_calories: z.boolean(),
  shows_protein: z.boolean(),
  shows_carbs: z.boolean(),
  shows_fat: z.boolean(),
  shows_progress: z.boolean(),
})

const linkRowSchema = z.object({
  id: z.string(),
  name: z.string(),
  url: z.string(),
  their_key: z.string(),
})

const openedRowSchema = z.object({
  id: z.string(),
  owner_id: z.string(),
  household_id: z.string(),
})

const ownerRowSchema = openedRowSchema.omit({ id: true })

const findSharing = async (
  client: FitnessSupabase,
  { personId, householdId }: FriendOwner,
): Promise<(SavedSharing & { id: string }) | null> => {
  const { data, error } = await client
    .schema('fitness')
    .from('friend_sharing')
    .select(SHARING_COLUMNS)
    .eq('household_id', householdId)
    .eq('owner_id', personId)
    .eq('is_deleted', false)
    .maybeSingle()
  if (error) throw fail('read sharing', error)
  if (!data) return null
  const row = sharingRowSchema.parse(data)
  return {
    id: row.id,
    isPaused: row.is_paused,
    timeZone: row.time_zone,
    items: SHARED_ITEMS.filter((item) => row[ITEM_COLUMNS[item]]),
  }
}

const sharingColumns = ({ isPaused, timeZone, items }: Partial<SavedSharing>) => ({
  ...(isPaused !== undefined && { is_paused: isPaused }),
  ...(timeZone !== undefined && { time_zone: timeZone }),
  ...(items &&
    Object.fromEntries(SHARED_ITEMS.map((item) => [ITEM_COLUMNS[item], items.includes(item)]))),
})

/** A friend removed: soft deleted, with both keys wiped so neither opens anything (ADR-0029). */
const removedLink = (at: Date, by: string | null) => ({
  is_deleted: true,
  deleted_at: at.toISOString(),
  deleted_by: by,
  their_key: null,
  my_key_hash: null,
})

/** The signed-in person's friends, through their own session: RLS keeps them private (ADR-0008). */
export const createSupabaseFriends = (
  client: FitnessSupabase,
  { householdId, userId, now = () => new Date() }: FitnessDbContext,
): FriendRepository => {
  const table = (name: string) => client.schema('fitness').from(name)
  const owner = { personId: userId, householdId }

  const updateSharing = async (id: string, columns: Record<string, unknown>) => {
    const { error } = await table('friend_sharing').update(columns).eq('id', id)
    if (error) throw fail('save sharing', error)
  }

  return {
    listLinks: async () => {
      const { data, error } = await table('friend_links')
        .select('id, name, url, their_key')
        .eq('household_id', householdId)
        .eq('owner_id', userId)
        .eq('is_deleted', false)
        .order('created_at')
      if (error) throw fail('list', error)
      return (data ?? []).map((row) => {
        const { id, name, url, their_key } = linkRowSchema.parse(row)
        return { id, name, url, theirKey: their_key }
      })
    },
    addLink: async ({ name, url, theirKey, myKeyHash }) => {
      const { error } = await table('friend_links').insert({
        household_id: householdId,
        name,
        url,
        their_key: theirKey,
        my_key_hash: myKeyHash,
      })
      if (error) throw fail('add', error)
    },
    removeLink: async (id) => {
      const { error } = await table('friend_links')
        .update(removedLink(now(), userId))
        .eq('id', id)
        .eq('owner_id', userId)
      if (error) throw fail('remove', error)
    },
    saveInvite: async ({ codeHash, expiresAt }) => {
      const { error } = await table('friend_invites').insert({
        household_id: householdId,
        code_hash: codeHash,
        expires_at: expiresAt.toISOString(),
      })
      if (error) throw fail('invite', error)
    },
    loadSharing: async () => {
      const saved = await findSharing(client, owner)
      if (!saved) return null
      const { isPaused, items, timeZone } = saved
      return { isPaused, items, timeZone }
    },
    saveSharing: async (change) => {
      const columns = sharingColumns(change)
      const existing = await findSharing(client, owner)
      if (existing) return updateSharing(existing.id, columns)
      const { error } = await table('friend_sharing').insert({
        household_id: householdId,
        ...columns,
      })
      if (!error) return
      const raced = error.code === UNIQUE_VIOLATION ? await findSharing(client, owner) : null
      if (!raced) throw fail('save sharing', error)
      await updateSharing(raced.id, columns)
    },
  }
}

const acceptArgs = (codeHash: string, { name, url, theirKey, myKeyHash }: NewFriendLink) => ({
  p_code_hash: codeHash,
  p_name: name,
  p_url: url,
  p_their_key: theirKey,
  p_my_key_hash: myKeyHash,
})

/**
 * What a friend's app reaches, with nobody signed in.
 *
 * @param admin The service role, which skips RLS: every query here starts from a secret's hash, or
 * from the owner that hash led to, and that is the only thing keeping it narrow (ADR-0029).
 */
export const createSupabaseFriendDoor = (
  admin: FitnessSupabase,
  now: () => Date = () => new Date(),
): FriendDoorRepository => ({
  findByKeyHash: async (hash) => {
    const { data, error } = await admin
      .schema('fitness')
      .from('friend_links')
      .select('id, owner_id, household_id')
      .eq('my_key_hash', hash)
      .eq('is_deleted', false)
      .maybeSingle()
    if (error) throw fail('find by key', error)
    if (!data) return null
    const row = openedRowSchema.parse(data)
    return { linkId: row.id, personId: row.owner_id, householdId: row.household_id }
  },
  acceptInvite: async (codeHash, link) => {
    const { data, error } = (await admin
      .schema('fitness')
      .rpc('accept_friend_invite', acceptArgs(codeHash, link))) as {
      data: unknown
      error: { message?: string; code?: string } | null
    }
    if (error) throw fail('accept invite', error)
    const [row] = z.array(ownerRowSchema).parse(data ?? [])
    return row ? { personId: row.owner_id, householdId: row.household_id } : null
  },
  closeLink: async ({ linkId, personId }) => {
    const { error } = await admin
      .schema('fitness')
      .from('friend_links')
      .update(removedLink(now(), null))
      .eq('id', linkId)
      .eq('owner_id', personId)
    if (error) throw fail('close', error)
  },
  loadSharing: async (owner) => {
    const saved = await findSharing(admin, owner)
    if (!saved) return null
    const { isPaused, items, timeZone } = saved
    return { isPaused, items, timeZone }
  },
})
