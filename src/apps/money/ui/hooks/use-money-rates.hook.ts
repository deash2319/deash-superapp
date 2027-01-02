import { useEffect, useMemo, useSyncExternalStore } from 'react'
import { z } from 'zod'
import {
  CURRENCY_CODES,
  dailyRatesSchema,
  type CurrencyCode,
  type DailyRates,
} from '../../domain/money-currency.entity'
import { CURRENCY } from '../../domain/money.constants'

/** Where this phone keeps the last rates it read, for a bill typed without a signal. */
export const RATES_KEY = 'money:rates'
/** Where this phone keeps the currency a bill was last paid in. */
export const LAST_CURRENCY_KEY = 'money:currency'
export const RATES_PATH = '/api/money/rates'

const keptSchema = z.object({
  /** The day they were read on, which can be later than the day they are of. */
  readOn: z.string(),
  rates: dailyRatesSchema,
})

const read = (key: string) => {
  try {
    return localStorage.getItem(key)
  } catch {
    // Storage is blocked on this phone.
    return null
  }
}

const listeners = new Set<() => void>()
const write = (key: string, value: string) => {
  try {
    localStorage.setItem(key, value)
  } catch {
    // Nothing is kept then, and a bill asks for its SGD amount.
  }
  for (const listener of listeners) listener()
}
const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}

const parseKept = (text: string | null) => {
  try {
    const kept = keptSchema.safeParse(JSON.parse(text ?? 'null'))
    return kept.success ? kept.data : null
  } catch {
    return null
  }
}

/** The last rates this phone has, and the currency used last, which the picker offers first. */
export const useMoneyRates = () => {
  const text = useSyncExternalStore(
    subscribe,
    () => read(RATES_KEY),
    () => null,
  )
  const last = useSyncExternalStore(
    subscribe,
    () => read(LAST_CURRENCY_KEY),
    () => null,
  )
  const rates = useMemo<DailyRates | null>(() => parseKept(text)?.rates ?? null, [text])
  const lastUsed: CurrencyCode = CURRENCY_CODES.find((code) => code === last) ?? CURRENCY
  return {
    rates,
    lastUsed,
    remember: (currency: CurrencyCode) => write(LAST_CURRENCY_KEY, currency),
  }
}

/**
 * Reads the day's rates once Money is open, so that adding a bill never waits for them. Without an
 * answer the last ones stay, and it is tried again when the signal is back.
 *
 * @param day Today, `YYYY-MM-DD`.
 */
export const useLoadMoneyRates = (day: string, isOn: boolean) => {
  useEffect(() => {
    if (!isOn) return
    const stop = new AbortController()
    const load = async () => {
      if (parseKept(read(RATES_KEY))?.readOn === day) return
      try {
        const response = await fetch(RATES_PATH, { signal: stop.signal })
        const rates = dailyRatesSchema.safeParse(await response.json())
        if (rates.success && !stop.signal.aborted) {
          write(RATES_KEY, JSON.stringify({ readOn: day, rates: rates.data }))
        }
      } catch {
        // No signal, or Money was closed: the last rates stay.
      }
    }
    void load()
    window.addEventListener('online', load)
    return () => {
      stop.abort()
      window.removeEventListener('online', load)
    }
  }, [day, isOn])
}
