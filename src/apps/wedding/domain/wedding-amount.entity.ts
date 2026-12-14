/**
 * Reads what someone typed as an amount: "12", "12.5", "$1,204.30".
 * Returns whole cents, or null when it is not a number with at most two decimals.
 */
export const toCents = (input: string): number | null => {
  const cleaned = input.trim().replace(/S\$|SGD|[\s,$]/gi, '')
  const match = /^(\d*)(?:\.(\d{1,2}))?$/.exec(cleaned)
  if (!match) return null
  const [, whole = '', fraction = ''] = match
  if (whole === '' && fraction === '') return null
  return Number(whole || '0') * 100 + Number(fraction.padEnd(2, '0'))
}

const wholeFormat = new Intl.NumberFormat('en-SG', { maximumFractionDigits: 0 })
const exactFormat = new Intl.NumberFormat('en-SG', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

/** `800000` → `$8,000`, `125050` → `$1,250.50`: cents only when there are some. */
export const formatMoney = (cents: number) => {
  const dollars = Math.abs(cents) / 100
  const text = (cents % 100 === 0 ? wholeFormat : exactFormat).format(dollars)
  return `${cents < 0 ? '-' : ''}$${text}`
}

/** `125050` → `1250.50`, `30000` → `300`, for an input's starting value. */
export const centsToInput = (cents: number) =>
  cents % 100 === 0 ? String(cents / 100) : (cents / 100).toFixed(2)

export const sumCents = (amounts: readonly number[]) =>
  amounts.reduce((total, amount) => total + amount, 0)

/** Share of a total as a whole percent, 0–100; 0 when there is no total. */
export const percentOf = (part: number, total: number) =>
  total <= 0 ? 0 : Math.min(100, Math.max(0, Math.round((part / total) * 100)))
