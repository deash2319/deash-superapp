import { loadMoneyRates } from '@/apps/money'

/**
 * The newest daily exchange rates, or null. A route and not a server action, because a browser
 * runs those one at a time and a slow answer here would hold up a bill being saved.
 */
export const GET = async () => Response.json(await loadMoneyRates())
