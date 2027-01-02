import 'server-only'
import { readExchangeRates } from '@/integrations/exchange-rates/exchange-rates'
import { findAddress } from '@/integrations/places/places'
import type { PinsServices, SgdConverter } from '../application/pins.ports'

const toSgd: SgdConverter = async (cents, currency) => {
  const day = new Date().toISOString().slice(0, 10)
  // How much one SGD is in theirs, so dividing gives ours.
  const rates = await readExchangeRates('SGD', [currency], day).catch(() => null)
  const rate = rates?.rates[currency]
  return rate ? Math.round(cents / rate) : null
}

/** The map and the exchange rates, as the use cases ask for them. */
export const pinsServices: PinsServices = { findAddress, toSgd }
