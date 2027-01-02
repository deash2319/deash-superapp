import 'server-only'
import { readSmallJson } from '@/lib/small-json'

/** A friend's app gets this long to answer. */
const TIMEOUT_MS = 6_000

const call = async (url: string, init: RequestInit) => {
  const response = await fetch(url, {
    ...init,
    cache: 'no-store',
    // A redirect could lead anywhere, an address inside our own network included.
    redirect: 'manual',
    signal: AbortSignal.timeout(TIMEOUT_MS),
  })
  if (response.status !== 200) {
    await response.body?.cancel()
    return { status: response.status }
  }
  return { status: 200, data: await readSmallJson(response) }
}

const withKey = (key?: string): Record<string, string> =>
  key ? { authorization: `Bearer ${key}` } : {}

/**
 * Calls friends' apps (ADR-0029). Callers check the address first (`safeFriendUrl`), as it comes
 * from someone else. Throws when an app is down, too slow, or answers with anything but small JSON.
 */
export const friendApps = {
  get: (url: string, key: string) => call(url, { headers: withKey(key) }),
  post: (url: string, data: object, key?: string) =>
    call(url, {
      method: 'POST',
      body: JSON.stringify(data),
      headers: { 'content-type': 'application/json', ...withKey(key) },
    }),
}
