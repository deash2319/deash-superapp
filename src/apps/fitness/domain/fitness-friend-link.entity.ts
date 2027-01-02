import { z } from 'zod'
import type { FriendCard } from './fitness-friend-card.entity'

/** Whose friends these are. Friends belong to one person, never to the household (ADR-0008). */
export type FriendOwner = { personId: string; householdId: string }

/** A friend as the server knows them. `theirKey` opens their card and never reaches a browser. */
export type FriendLink = { id: string; name: string; url: string; theirKey: string }

/** A friend as the screen knows them. */
export type Friend = Pick<FriendLink, 'id' | 'name'>

/**
 * How a friend's day came back: their card, "not sharing right now", "could not reach their app",
 * or that they removed the link.
 */
export type FriendToday =
  (Friend & { state: 'ok' | 'away'; card: FriendCard }) | (Friend & { state: 'offline' | 'ended' })

/** How long an invite can be used. */
export const INVITE_DAYS = 7

/** Keys and invite codes: 32 random bytes as base64url. */
const SECRET = /^[\w-]{43}$/
export const isFriendSecret = (value: unknown): value is string =>
  typeof value === 'string' && SECRET.test(value)

const PUBLIC_HOST = /^[a-z0-9.-]+\.[a-z][a-z0-9-]*$/
const PRIVATE_HOST = /(^|\.)(localhost|local|internal|lan|home|arpa)$/

/**
 * A friend's address, or null. It comes from someone else and our server will call it, so only an
 * ordinary public web address is let through: https, a real name rather than a number, and no
 * port, password or query.
 *
 * @param allowLocal For tests, where both apps run on this computer.
 */
export const safeFriendUrl = (input: unknown, allowLocal = false): string | null => {
  const url = typeof input === 'string' ? URL.parse(input) : null
  if (!url) return null
  if (allowLocal && url.hostname === 'localhost') return url.origin + url.pathname
  const host = url.hostname.toLowerCase().replace(/\.$/, '')
  const isPublic = PUBLIC_HOST.test(host) && !PRIVATE_HOST.test(host)
  const isPlain = !url.port && !url.username && !url.password && !url.search
  return url.protocol === 'https:' && isPublic && isPlain ? `https://${host}${url.pathname}` : null
}

/** The address and code of an invite, found anywhere in what was pasted; null without one. */
export const readInvite = (pasted: string) => {
  const [address, code] =
    pasted.match(/https?:\/\/[^\s#]+#[\w-]{43}(?![\w-])/)?.[0].split('#') ?? []
  return address && code ? { address, code } : null
}

/** What a friend's app sends to use an invite. */
export const connectSchema = z.object({
  fc: z.literal(1),
  do: z.literal('connect'),
  invite: z.string().regex(SECRET),
  key: z.string().regex(SECRET),
  url: z.string(),
  // Read with `friendName`: a missing or odd name is no reason to refuse a friend.
  name: z.unknown().optional(),
})

/** What a friend's app answers when our person uses their invite. */
export const connectedSchema = z.object({
  fc: z.literal(1),
  key: z.string().regex(SECRET),
  name: z.unknown().optional(),
})
