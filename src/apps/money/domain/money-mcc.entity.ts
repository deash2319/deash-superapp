/**
 * Merchant category codes (MCCs): the four-digit code a shop's card terminal sends with every
 * payment, which banks use to decide whether a payment earns cashback, miles or points.
 */

/** Whitelist: the card earns on these codes. Blacklist: the card earns nothing on them. */
export const MCC_LISTS = ['earns', 'excluded'] as const
export type MccList = (typeof MCC_LISTS)[number]

export const MCC_LIST_LABELS: Record<MccList, string> = {
  earns: 'Earns (whitelist)',
  excluded: "Doesn't earn (blacklist)",
}

export const MCC_MIN = 0
export const MCC_MAX = 9999
export const MCC_NOTE_MAX = 120
/** Codes one save can add; a bank's whole list rarely runs past a few dozen. */
export const MCC_RANGES_MAX = 100

/** One code (`from` = `to`) or a run of codes, both ends included, on one card's list. */
export type MccRule = {
  id: string
  cardId: string
  list: MccList
  from: number
  to: number
  note: string | null
  createdAt: Date
}

export type MccRange = { from: number; to: number }

/** `742` → `0742`: codes are always shown with four digits. */
export const formatMcc = (code: number) => String(code).padStart(4, '0')

/** `5812`, or `5811–5814` for a run. */
export const formatMccRange = ({ from, to }: MccRange) =>
  from === to ? formatMcc(from) : `${formatMcc(from)}–${formatMcc(to)}`

/** A code typed in: exactly four digits, so `742` is not quietly read as `0742`. */
export const parseMcc = (input: string): number | null => {
  const text = input.trim()
  return /^\d{4}$/.test(text) ? Number(text) : null
}

/**
 * Codes as a bank lists them, such as `5811-5814, 5499 5812`: separated by commas, spaces,
 * semicolons or new lines, a run written with a dash. Null when any part is not a code, when a
 * run goes backwards, or when nothing was typed, so a typo never saves half a list.
 */
export const parseMccRanges = (input: string): MccRange[] | null => {
  // A dash with spaces around it still joins the two ends of a run.
  const text = input.replace(/\s*[-–—]\s*/g, '-').trim()
  if (text === '') return null
  const parts = text.split(/[\s,;]+/).filter((part) => part !== '')
  const ranges: MccRange[] = []
  for (const part of parts) {
    const match = /^(\d{4})(?:-(\d{4}))?$/.exec(part)
    if (!match) return null
    const from = Number(match[1])
    const to = match[2] === undefined ? from : Number(match[2])
    if (to < from) return null
    if (!ranges.some((range) => range.from === from && range.to === to)) ranges.push({ from, to })
  }
  return ranges.length > MCC_RANGES_MAX ? null : ranges
}

export const isMccRange = ({ from, to }: MccRange) =>
  Number.isInteger(from) && Number.isInteger(to) && from >= MCC_MIN && to <= MCC_MAX && from <= to

export const coversMcc = (range: MccRange, code: number) => code >= range.from && code <= range.to

/** What a card's lists say about one code. */
export type MccVerdict = {
  /** A blacklist entry wins over a whitelist one, since the bank pays nothing on it. */
  verdict: MccList | 'not-listed'
  /** The entries that cover the code. */
  matches: MccRule[]
  /** True when the code is on both lists, which is worth a look at the bank's terms. */
  isOnBoth: boolean
}

export const mccVerdict = (rules: readonly MccRule[], code: number): MccVerdict => {
  const matches = rules.filter((rule) => coversMcc(rule, code))
  const isExcluded = matches.some((rule) => rule.list === 'excluded')
  const isEarning = matches.some((rule) => rule.list === 'earns')
  return {
    verdict: isExcluded ? 'excluded' : isEarning ? 'earns' : 'not-listed',
    matches,
    isOnBoth: isExcluded && isEarning,
  }
}

/** A card's entries in code order, each list on its own. */
export const sortMccRules = (rules: readonly MccRule[]) =>
  [...rules].sort((a, b) => a.from - b.from || a.to - b.to || a.id.localeCompare(b.id))

/**
 * Names of common codes, from the card networks' published list, so a code reads as a kind of
 * shop. Only a label: banks decide what earns, and their own list is the one to go by.
 */
const MCC_NAMES: Readonly<Record<number, string>> = {
  4111: 'Local and commuter transport',
  4121: 'Taxis and ride-hailing',
  4511: 'Airlines',
  4722: 'Travel agencies',
  4814: 'Telecom services',
  4900: 'Utilities',
  5045: 'Computers and software',
  5311: 'Department stores',
  5331: 'Variety stores',
  5399: 'General merchandise',
  5411: 'Supermarkets and grocery stores',
  5499: 'Food stores',
  5541: 'Petrol stations',
  5542: 'Automated fuel pumps',
  5651: 'Family clothing',
  5691: 'Clothing stores',
  5732: 'Electronics stores',
  5812: 'Restaurants',
  5813: 'Bars',
  5814: 'Fast food',
  5912: 'Pharmacies',
  5977: 'Cosmetics stores',
  5999: 'Other retail',
  6300: 'Insurance',
  7011: 'Hotels',
  7832: 'Cinemas',
  8011: 'Doctors',
  8062: 'Hospitals',
  8299: 'Schools and education',
  9399: 'Government services',
}

/** The kind of shop a code stands for, or null for a code not in the short list. */
export const mccName = (code: number) => MCC_NAMES[code] ?? null
