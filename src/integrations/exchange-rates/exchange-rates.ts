import 'server-only'
import { cacheLife } from 'next/cache'
import { z } from 'zod'
import { readSmallJson } from '@/lib/small-json'

/**
 * Frankfurter: daily rates made from what central banks publish. Free, no key, no quota, and it
 * allows any use, paid ones too (frankfurter.dev, read on 2 Jan 2027).
 */
const ENDPOINT = 'https://api.frankfurter.dev/v2/rates'
const TIMEOUT_MS = 6_000

const rowSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  base: z.string(),
  quote: z.string(),
  rate: z.number().positive(),
})

/** How much of each currency one of `base` is, and the newest day those rates are of. */
export type ExchangeRates = { date: string; rates: Record<string, number> }

const readOnce = async (base: string, quotes: readonly string[]): Promise<ExchangeRates> => {
  const url = `${ENDPOINT}?${new URLSearchParams({ base, quotes: quotes.join(',') })}`
  const response = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) })
  if (!response.ok) {
    await response.body?.cancel()
    throw new Error(`status ${response.status}`)
  }
  const rows = z
    .array(rowSchema)
    .min(1)
    .parse(await readSmallJson(response))
    .filter((row) => row.base === base && quotes.includes(row.quote))
  return {
    date: rows
      .map(({ date }) => date)
      .reduce((newest, date) => (date > newest ? date : newest), ''),
    rates: Object.fromEntries(rows.map(({ quote, rate }) => [quote, rate])),
  }
}

/**
 * The newest rates, as currency codes. Only the codes are sent. Kept for the day it is asked for,
 * for every server there is, so the service is read once a day. Throws when it is down, too slow,
 * or answers with something else; that is not kept.
 *
 * @param day Today, `YYYY-MM-DD`, so that another day asks again.
 */
export const readExchangeRates = async (
  base: string,
  quotes: readonly string[],
  day: string,
): Promise<ExchangeRates> => {
  'use cache: remote'
  cacheLife('days')
  try {
    return await readOnce(base, quotes)
  } catch (error) {
    // Logged here, as Next hides the message of what a cached function throws.
    console.error(`exchange rates of ${day}:`, error instanceof Error ? error.message : error)
    throw error
  }
}
