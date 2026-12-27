import { toCents } from './money-amount.entity'
import { isDayKey } from './money-month.entity'
import { normaliseDescription } from './money-merchant-rule.entity'
import type { TransactionKind } from './money.constants'

/** One charge read from a statement, ready to check before it is imported. */
export type StatementLine = {
  spentOn: string
  description: string
  amountCents: number
  kind: TransactionKind
  /**
   * Same line, same ref, every time the statement is read, so importing it twice adds nothing.
   * Two identical charges on one day get `|0` and `|1`.
   */
  sourceRef: string
}

export type StatementRead = {
  lines: StatementLine[]
  /** Rows that looked like card bill payments and were left out. */
  skippedPayments: number
}

export type StatementReadError = 'empty-statement' | 'unreadable-statement'

/** Same shape as `Result` in @/lib/result, which domain code may not import. */
export type StatementReadResult =
  { ok: true; value: StatementRead } | { ok: false; error: StatementReadError }

/** Splits CSV text into rows, with quoted fields that can hold commas, quotes and newlines. */
export const parseCsv = (text: string): string[][] => {
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let quoted = false
  const source = text.replace(/^﻿/, '')
  for (let index = 0; index < source.length; index += 1) {
    const char = source[index]
    if (quoted) {
      if (char === '"' && source[index + 1] === '"') {
        field += '"'
        index += 1
      } else if (char === '"') quoted = false
      else field += char
    } else if (char === '"') quoted = true
    else if (char === ',') {
      row.push(field)
      field = ''
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && source[index + 1] === '\n') index += 1
      row.push(field)
      rows.push(row)
      row = []
      field = ''
    } else field += char
  }
  if (field !== '' || row.length > 0) {
    row.push(field)
    rows.push(row)
  }
  return rows
    .map((cells) => cells.map((cell) => cell.trim()))
    .filter((cells) => cells.some((cell) => cell !== ''))
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']
const pad = (value: number) => String(value).padStart(2, '0')

/**
 * Reads the date formats Singapore banks use: `03/11/2026`, `3/11/26`, `2026-11-03`,
 * `03 Nov 2026` and `03-Nov-2026`. Day comes before month, as on local statements.
 */
export const readStatementDate = (input: string): string | null => {
  const value = input.trim()
  const toKey = (year: number, month: number, day: number) => {
    const fullYear = year < 100 ? 2000 + year : year
    const key = `${fullYear}-${pad(month)}-${pad(day)}`
    return isDayKey(key) ? key : null
  }
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(value)
  if (iso) return toKey(Number(iso[1]), Number(iso[2]), Number(iso[3]))
  const numeric = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})$/.exec(value)
  if (numeric) return toKey(Number(numeric[3]), Number(numeric[2]), Number(numeric[1]))
  const named = /^(\d{1,2})[\s-]([a-z]{3})[a-z]*[\s-](\d{2}|\d{4})$/i.exec(value)
  if (named) {
    const month = MONTHS.indexOf((named[2] ?? '').toLowerCase()) + 1
    return month === 0 ? null : toKey(Number(named[3]), month, Number(named[1]))
  }
  return null
}

type Columns = {
  date: number
  description: number
  amount: number | null
  debit: number | null
  credit: number | null
}

const DESCRIPTION = /desc|detail|merchant|particular|narrat|payee|memo/
const REFERENCE = /reference|transaction/

const findColumn = (headers: readonly string[], pattern: RegExp, except: number[] = []) => {
  const index = headers.findIndex((header, at) => !except.includes(at) && pattern.test(header))
  return index === -1 ? null : index
}

const readColumns = (headers: readonly string[]): Columns | null => {
  const lower = headers.map((header) => header.toLowerCase())
  const date = findColumn(lower, /date/)
  if (date === null) return null
  const described = findColumn(lower, DESCRIPTION, [date])
  const description = described ?? findColumn(lower, REFERENCE, [date])
  if (description === null) return null
  const debit = findColumn(lower, /debit|withdraw|money out|spent/)
  const credit = findColumn(lower, /credit|deposit|money in|received/)
  const amount = findColumn(lower, /amount|amt|sgd/, [date, description])
  if (amount === null && debit === null) return null
  return { date, description, amount: debit === null ? amount : null, debit, credit }
}

const cellCents = (row: readonly string[], at: number) => toCents(row[at] ?? '') ?? 0

/** Card bill payments and transfers between your own accounts are not spending. */
const PAYMENT = /payment.*thank|thank you.*payment|(bill|card|giro|fast) payment/i
/**
 * Paying a card bill, as a bank account shows it: money going out to your own card, whose charges
 * are on the card's statement. Kept narrow, because "BILL PAYMENT SINGTEL", "GIRO PAYMENT" and
 * "DEBIT CARD PAYMENT" are spending.
 */
const CARD_BILL =
  /credit card|\bcc (bill|payment|pymt)|\b(dbs|posb|uob|ocbc|citi|citibank|hsbc|scb|chartered|maybank|amex|express)\b.*\bcards?\b/i
const PAYS = /payment|pymt|\bpay\b|\bbill\b|giro|transfer|trf/i
const NOT_A_CARD_BILL = /debit card|\bfees?\b|charges?\b|interest|insurance/i

/** A card bill being paid: on the card it brings the balance down, at the bank it goes out. */
const isCardPayment = (description: string, isOut: boolean) =>
  isOut
    ? CARD_BILL.test(description) && PAYS.test(description) && !NOT_A_CARD_BILL.test(description)
    : PAYMENT.test(description)
const REFUND = /refund|reversal|return|cashback|rebate/i

/**
 * Reads a bank or card statement exported as CSV. Finds the header row, then the date,
 * description and amount (one signed column, or separate debit and credit columns).
 * With one signed column, whichever sign most rows have is taken as spending.
 */
export const readStatementCsv = (text: string): StatementReadResult => {
  const rows = parseCsv(text)
  if (rows.length === 0) return { ok: false, error: 'empty-statement' }

  const headerAt = rows.slice(0, 20).findIndex((row) => readColumns(row) !== null)
  if (headerAt === -1) return { ok: false, error: 'unreadable-statement' }
  const columns = readColumns(rows[headerAt] ?? []) as Columns

  type Raw = { spentOn: string; description: string; outCents: number }
  const raws: Raw[] = []
  for (const row of rows.slice(headerAt + 1)) {
    const spentOn = readStatementDate(row[columns.date] ?? '')
    const description = (row[columns.description] ?? '').replace(/\s+/g, ' ').trim()
    if (spentOn === null || description === '') continue
    let outCents: number | null
    if (columns.amount !== null) {
      outCents = toCents(row[columns.amount] ?? '')
    } else {
      const debit = cellCents(row, columns.debit as number)
      const credit = columns.credit === null ? 0 : cellCents(row, columns.credit)
      outCents = Math.abs(debit) - Math.abs(credit)
    }
    if (outCents === null || outCents === 0) continue
    raws.push({ spentOn, description, outCents })
  }
  if (raws.length === 0) return { ok: false, error: 'empty-statement' }

  // A bank account shows spending as negative; a card statement shows it as positive.
  const negatives = raws.filter((raw) => raw.outCents < 0).length
  const flip = columns.amount !== null && negatives > raws.length / 2 ? -1 : 1

  const seen = new Map<string, number>()
  let skippedPayments = 0
  const lines: StatementLine[] = []
  for (const raw of raws) {
    const out = raw.outCents * flip
    if (isCardPayment(raw.description, out > 0)) {
      skippedPayments += 1
      continue
    }
    const amountCents = Math.abs(out)
    let kind: TransactionKind = 'spend'
    if (out < 0) kind = REFUND.test(raw.description) ? 'refund' : 'income'
    const base = `${raw.spentOn}|${out}|${normaliseDescription(raw.description)}`
    const count = seen.get(base) ?? 0
    seen.set(base, count + 1)
    lines.push({
      spentOn: raw.spentOn,
      description: raw.description.slice(0, 200),
      amountCents,
      kind,
      sourceRef: `${base}|${count}`,
    })
  }
  return { ok: true, value: { lines, skippedPayments } }
}
