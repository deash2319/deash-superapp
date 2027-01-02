import 'server-only'
import { readExchangeRates } from '@/integrations/exchange-rates/exchange-rates'
import { getViewer } from '@/lib/auth/viewer'
import type { RatesReader } from '../application/money.ports'
import { dailyRatesSchema, OVERSEAS_CODES, type DailyRates } from '../domain/money-currency.entity'
import { CURRENCY } from '../domain/money.constants'

const readRates: RatesReader = async (day) => {
  const { date, rates } = await readExchangeRates(CURRENCY, OVERSEAS_CODES, day)
  // No more decimals than the database keeps, so that an estimate comes out the same there.
  const perSgd = Object.entries(rates).map(([code, rate]) => [code, Number(rate.toFixed(8))])
  return dailyRatesSchema.parse({ date, perSgd: Object.fromEntries(perSgd) })
}

/**
 * The newest daily rates for a signed-in phone. Null when nobody is signed in or there are none
 * right now: the phone then goes on with the last ones it has, or asks for the SGD amount.
 */
export const loadMoneyRates = async (now = new Date()): Promise<DailyRates | null> => {
  if (!(await getViewer()).ok) return null
  try {
    return await readRates(now.toISOString().slice(0, 10))
  } catch {
    console.error('money rates not read')
    return null
  }
}
