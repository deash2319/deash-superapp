import 'server-only'
import { readExchangeRates } from '@/integrations/exchange-rates/exchange-rates'
import { getViewer } from '@/lib/auth/viewer'
import type { RatesReader } from '../application/money.ports'
import { dailyRatesSchema, OVERSEAS_CODES, type DailyRates } from '../domain/money-currency.entity'
import { CURRENCY } from '../domain/money.constants'

const readRates: RatesReader = async (day) => {
  const { date, rates } = await readExchangeRates(CURRENCY, OVERSEAS_CODES, day)
  return dailyRatesSchema.parse({ date, perSgd: rates })
}

/**
 * The newest daily rates for a signed-in phone. Null when nobody is signed in or there are none
 * right now: the phone then goes on with the last ones it has, or asks for the SGD amount.
 */
export const loadMoneyRates = async (now = new Date()): Promise<DailyRates | null> => {
  if (!(await getViewer()).ok) return null
  try {
    return await readRates(now.toISOString().slice(0, 10))
  } catch (error) {
    console.error('money rates not read', error instanceof Error ? error.message : error)
    return null
  }
}
