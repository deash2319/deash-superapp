import 'server-only'
import { z } from 'zod'
import { readSmallJson } from '@/lib/small-json'
import type { FoundAddress } from './places.types'

const ENDPOINT = 'https://nominatim.openstreetmap.org/search'
const TIMEOUT_MS = 6_000
const MAX_BYTES = 200_000
/** OpenStreetMap's rules: at most one request a second, from an app that says who it is. */
const GAP_MS = 1_100
const HEADERS = {
  'user-agent': 'deash-superapp (https://github.com/deash2319/deash-superapp)',
  'accept-language': 'en',
}

const resultSchema = z.object({
  lat: z.coerce.number(),
  lon: z.coerce.number(),
  display_name: z.string(),
  address: z.object({ postcode: z.string().optional() }).optional(),
})

// Requests wait in line, so two places saved together still ask one at a time.
let line: Promise<unknown> = Promise.resolve()
const inLine = <T>(ask: () => Promise<T>): Promise<T> => {
  const turn = line.then(ask)
  line = turn
    .catch(() => undefined)
    .then(() => new Promise((resolve) => setTimeout(resolve, GAP_MS)))
  return turn
}

/** Addresses in one country for some words, best first. Throws when the service is down. */
export const searchNominatim = (country: string, words: string): Promise<FoundAddress[]> =>
  inLine(async () => {
    const query = new URLSearchParams({
      q: words,
      countrycodes: country.toLowerCase(),
      format: 'jsonv2',
      addressdetails: '1',
      limit: '3',
    })
    const response = await fetch(`${ENDPOINT}?${query}`, {
      headers: HEADERS,
      cache: 'no-store',
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
    if (!response.ok) {
      await response.body?.cancel()
      throw new Error(`Nominatim answered ${response.status}`)
    }
    return z
      .array(resultSchema)
      .parse(await readSmallJson(response, MAX_BYTES))
      .map(({ lat, lon, display_name, address }) => ({
        address: display_name.slice(0, 300),
        postalCode: address?.postcode?.slice(0, 12) ?? null,
        latitude: lat,
        longitude: lon,
      }))
  })
