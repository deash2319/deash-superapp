import 'server-only'
import type { Result } from '@/lib/result'
import { searchNominatim } from './nominatim'
import { hasOneMapAccount, searchOneMap } from './onemap'
import type { FoundAddress } from './places.types'

export type { FoundAddress } from './places.types'

/**
 * Where an address is. OneMap in Singapore, when its account is set up; OpenStreetMap everywhere
 * else, and in Singapore when OneMap is not there or finds nothing. Only the address is sent.
 */
export const findAddress = async ({
  country,
  words,
}: {
  country: string
  words: string
}): Promise<Result<FoundAddress[], 'failed'>> => {
  if (country === 'SG' && hasOneMapAccount()) {
    try {
      const found = await searchOneMap(words)
      if (found.length > 0) return { ok: true, value: found }
    } catch (error) {
      console.error('address search:', error instanceof Error ? error.message : error)
    }
  }
  try {
    return { ok: true, value: await searchNominatim(country, words) }
  } catch (error) {
    console.error('address search:', error instanceof Error ? error.message : error)
    return { ok: false, error: 'failed' }
  }
}
