type Country = { currency: string; timeZone: string | null }

/**
 * Countries we are likely to save places in. A country that has several time zones has none here,
 * so the app never guesses whether a place there is open. Any other country still works by its code.
 */
const COUNTRIES: Record<string, Country> = {
  SG: { currency: 'SGD', timeZone: 'Asia/Singapore' },
  MY: { currency: 'MYR', timeZone: 'Asia/Kuala_Lumpur' },
  KR: { currency: 'KRW', timeZone: 'Asia/Seoul' },
  JP: { currency: 'JPY', timeZone: 'Asia/Tokyo' },
  TW: { currency: 'TWD', timeZone: 'Asia/Taipei' },
  HK: { currency: 'HKD', timeZone: 'Asia/Hong_Kong' },
  MO: { currency: 'MOP', timeZone: 'Asia/Macau' },
  CN: { currency: 'CNY', timeZone: 'Asia/Shanghai' },
  TH: { currency: 'THB', timeZone: 'Asia/Bangkok' },
  VN: { currency: 'VND', timeZone: 'Asia/Ho_Chi_Minh' },
  PH: { currency: 'PHP', timeZone: 'Asia/Manila' },
  IN: { currency: 'INR', timeZone: 'Asia/Kolkata' },
  ID: { currency: 'IDR', timeZone: null },
  AU: { currency: 'AUD', timeZone: null },
  NZ: { currency: 'NZD', timeZone: 'Pacific/Auckland' },
  GB: { currency: 'GBP', timeZone: 'Europe/London' },
  FR: { currency: 'EUR', timeZone: 'Europe/Paris' },
  IT: { currency: 'EUR', timeZone: 'Europe/Rome' },
  DE: { currency: 'EUR', timeZone: 'Europe/Berlin' },
  ES: { currency: 'EUR', timeZone: null },
  CH: { currency: 'CHF', timeZone: 'Europe/Zurich' },
  US: { currency: 'USD', timeZone: null },
  CA: { currency: 'CAD', timeZone: null },
}

export const HOME_COUNTRY = 'SG'

const names = new Intl.DisplayNames(['en'], { type: 'region', fallback: 'code' })

export const countryName = (code: string) => names.of(code) ?? code

/** The flag emoji of a two-letter code: each letter's regional indicator. */
export const flagOf = (code: string) =>
  [...code.toUpperCase()]
    .map((letter) => String.fromCodePoint(0x1f1e6 + letter.charCodeAt(0) - 65))
    .join('')

/** What a place there charges in; null when we don't know and it has to be said. */
export const currencyOf = (code: string) => COUNTRIES[code]?.currency ?? null

/** The clock on its walls; null when the country has several or we don't know it. */
export const timeZoneOf = (code: string) => COUNTRIES[code]?.timeZone ?? null

/** Home first, then by name, each once. */
export const sortCountries = (codes: readonly string[]) =>
  [...new Set(codes)].sort((a, b) => {
    if (a === HOME_COUNTRY || b === HOME_COUNTRY) return a === HOME_COUNTRY ? -1 : 1
    return countryName(a).localeCompare(countryName(b))
  })
