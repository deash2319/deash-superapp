/**
 * Reads what someone typed as an amount: "12", "12.5", "$1,204.30", "(14.20)".
 * Returns whole cents, or null when it is not a number with at most two decimals.
 * Parentheses and a leading minus both mean negative, as on bank statements.
 */
export const toCents = (input: string): number | null => {
  const trimmed = input.trim()
  const isBracketed = /^\(.*\)$/.test(trimmed)
  const inner = isBracketed ? trimmed.slice(1, -1) : trimmed
  const cleaned = inner.replace(/S\$|SGD|[\s,$]/gi, '')
  const match = /^([+-]?)(\d*)(?:\.(\d{1,2}))?$/.exec(cleaned)
  if (!match) return null
  const [, sign, whole, fraction = ''] = match
  if (whole === '' && fraction === '') return null
  const cents = Number(whole || '0') * 100 + Number(fraction.padEnd(2, '0'))
  const isNegative = isBracketed !== (sign === '-')
  return isNegative && cents !== 0 ? -cents : cents
}

const wholeFormat = new Intl.NumberFormat('en-SG', { maximumFractionDigits: 0 })
const exactFormat = new Intl.NumberFormat('en-SG', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

/**
 * `231800` → `$2,318`, `1420` → `$14.20`, `-500` → `-$5`.
 * Totals drop the cents when there are none; `exact` always shows them, for single charges.
 */
export const formatMoney = (cents: number, { exact = false } = {}) => {
  const dollars = Math.abs(cents) / 100
  const showCents = exact || cents % 100 !== 0
  const text = (showCents ? exactFormat : wholeFormat).format(dollars)
  return `${cents < 0 ? '-' : ''}$${text}`
}

/** `1420` → `14.20`, for an input's starting value. */
export const centsToInput = (cents: number) => (cents / 100).toFixed(2)

export const sumCents = (amounts: readonly number[]) =>
  amounts.reduce((total, amount) => total + amount, 0)

/** Share of a total as a whole percent, 0–100; 0 when there is no total. */
export const percentOf = (part: number, total: number) =>
  total <= 0 ? 0 : Math.min(100, Math.max(0, Math.round((part / total) * 100)))

/** `6338` → `+$63.38`, `-1500` → `−$15.00`, always with the cents, for what goes either way. */
export const formatSigned = (cents: number) => {
  const sign = cents > 0 ? '+' : '−'
  return `${cents === 0 ? '' : sign}${formatMoney(Math.abs(cents), { exact: true })}`
}
