import 'server-only'
import { z } from 'zod'
import { readSmallJson } from '@/lib/small-json'
import type { FoundAddress } from './places.types'

const HOST = 'https://www.onemap.gov.sg'
const TIMEOUT_MS = 6_000
const MAX_BYTES = 200_000
/** Ask for a new token this long before the old one ends. */
const EARLY_SECONDS = 60 * 60

const tokenSchema = z.object({
  access_token: z.string().min(1),
  // Unix seconds, which OneMap writes as text.
  expiry_timestamp: z.coerce.number(),
})

const resultSchema = z.object({
  ADDRESS: z.string(),
  POSTAL: z.string(),
  LATITUDE: z.coerce.number(),
  LONGITUDE: z.coerce.number(),
})
const searchSchema = z.object({ results: z.array(z.unknown()) })

const account = () => {
  const email = process.env.ONEMAP_EMAIL
  const password = process.env.ONEMAP_PASSWORD
  return email && password ? { email, password } : null
}

/** Whether a OneMap account is set up. Its address search needs one; its map tiles do not. */
export const hasOneMapAccount = () => account() !== null

const readJson = async (path: string, init: RequestInit) => {
  const response = await fetch(`${HOST}${path}`, {
    ...init,
    cache: 'no-store',
    signal: AbortSignal.timeout(TIMEOUT_MS),
  })
  if (!response.ok) {
    await response.body?.cancel()
    throw new Error(`OneMap answered ${response.status}`)
  }
  return readSmallJson(response, MAX_BYTES)
}

// A token works for three days, so each server keeps the one it has.
let token: { value: string; endsAt: number } | null = null

const getToken = async () => {
  const now = Date.now() / 1000
  if (token && token.endsAt - EARLY_SECONDS > now) return token.value
  const body = JSON.stringify(account())
  const headers = { 'content-type': 'application/json' }
  const answer = tokenSchema.parse(
    await readJson('/api/auth/post/getToken', { method: 'POST', headers, body }),
  )
  token = { value: answer.access_token, endsAt: answer.expiry_timestamp }
  return token.value
}

/** "66 KAMPONG BUGIS SINGAPORE 338987" as an address we would write, without the postal code. */
const tidy = (address: string, postal: string) =>
  address
    .replace(new RegExp(`\\s*SINGAPORE\\s+${postal}$`), '')
    .toLowerCase()
    .replace(
      /(^|[\s(/-])(\p{L})/gu,
      (_, before: string, letter: string) => before + letter.toUpperCase(),
    )

/** Singapore addresses for a postal code or some words, best first. Throws when OneMap is down. */
export const searchOneMap = async (words: string): Promise<FoundAddress[]> => {
  const query = new URLSearchParams({ searchVal: words, returnGeom: 'Y', getAddrDetails: 'Y' })
  const headers = { authorization: `Bearer ${await getToken()}` }
  const { results } = searchSchema.parse(
    await readJson(`/api/common/elastic/search?${query}`, { headers }),
  )
  return results.flatMap((raw) => {
    const row = resultSchema.safeParse(raw)
    if (!row.success) return []
    const { ADDRESS, POSTAL, LATITUDE, LONGITUDE } = row.data
    const postalCode = /^\d{6}$/.test(POSTAL) ? POSTAL : null
    return [
      {
        address: tidy(ADDRESS, POSTAL),
        postalCode,
        latitude: LATITUDE,
        longitude: LONGITUDE,
      },
    ]
  })
}
