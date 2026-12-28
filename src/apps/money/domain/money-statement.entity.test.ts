import { describe, expect, it } from 'vitest'
import { parseCsv, readStatementCsv, readStatementDate } from './money-statement.entity'

describe('parseCsv', () => {
  it('handles quotes, commas inside quotes, doubled quotes and CRLF', () => {
    const text = 'a,"b, c","say ""hi"""\r\n1,2,3\n\n'
    expect(parseCsv(text)).toEqual([
      ['a', 'b, c', 'say "hi"'],
      ['1', '2', '3'],
    ])
  })
})

describe('readStatementDate', () => {
  it('reads day-first and ISO dates', () => {
    expect(readStatementDate('03/11/2026')).toBe('2026-11-03')
    expect(readStatementDate('3/11/26')).toBe('2026-11-03')
    expect(readStatementDate('2026-11-03')).toBe('2026-11-03')
    expect(readStatementDate('03 Nov 2026')).toBe('2026-11-03')
    expect(readStatementDate('03-Nov-2026')).toBe('2026-11-03')
  })

  it('refuses impossible and unknown dates', () => {
    expect(readStatementDate('31/02/2026')).toBeNull()
    expect(readStatementDate('Total')).toBeNull()
    expect(readStatementDate('03 Foo 2026')).toBeNull()
  })
})

describe('readStatementCsv', () => {
  it('reads a card statement with a title block, a signed column and a bill payment', () => {
    const csv = [
      'DBS Card Statement',
      'Card ending 1234',
      '',
      'Transaction Date,Description,Amount (SGD)',
      '01/11/2026,GRAB* A-6XYZ SINGAPORE SG,14.20',
      '03/11/2026,"UNIQLO ION, ORCHARD",59.90',
      '03/11/2026,"UNIQLO ION, ORCHARD",59.90',
      '05/11/2026,UNIQLO REFUND,-20.00',
      '10/11/2026,PAYMENT - THANK YOU,-500.00',
      ',Total,113.90',
    ].join('\n')

    const result = readStatementCsv(csv)
    if (!result.ok) throw new Error(result.error)

    expect(result.value.skippedPayments).toBe(1)
    expect(result.value.lines.map(({ amountCents, kind }) => [amountCents, kind])).toEqual([
      [1420, 'spend'],
      [5990, 'spend'],
      [5990, 'spend'],
      [2000, 'refund'],
    ])
    expect(result.value.lines[1]?.sourceRef).toBe('2026-11-03|5990|uniqlo ion orchard|0')
    expect(result.value.lines[2]?.sourceRef).toBe('2026-11-03|5990|uniqlo ion orchard|1')
  })

  it('reads a bank account where spending is negative', () => {
    const csv = [
      'Date,Details,Amount',
      '2026-11-01,NTUC FAIRPRICE,-38.55',
      '2026-11-02,SPOTIFY,-11.98',
      '2026-11-25,SALARY,5000.00',
    ].join('\n')

    const result = readStatementCsv(csv)
    if (!result.ok) throw new Error(result.error)
    expect(result.value.lines.map(({ amountCents, kind }) => [amountCents, kind])).toEqual([
      [3855, 'spend'],
      [1198, 'spend'],
      [500000, 'income'],
    ])
  })

  it('leaves out paying a card bill from the bank account, but not other bills', () => {
    const csv = [
      'Date,Details,Withdrawal,Deposit',
      '2026-11-10,BILL PAYMENT DBS CARDS,1250.00,',
      '2026-11-11,CREDIT CARD PAYMENT UOB,300.00,',
      '2026-11-12,BILL PAYMENT SINGTEL,45.00,',
      '2026-11-13,GIRO PAYMENT SP SERVICES,120.00,',
      '2026-11-14,DEBIT CARD PAYMENT NTUC,20.00,',
      '2026-11-15,CREDIT CARD ANNUAL FEE PAYMENT,196.20,',
    ].join('\n')

    const result = readStatementCsv(csv)
    if (!result.ok) throw new Error(result.error)
    expect(result.value.skippedPayments).toBe(2)
    expect(result.value.lines.map(({ description }) => description)).toEqual([
      'BILL PAYMENT SINGTEL',
      'GIRO PAYMENT SP SERVICES',
      'DEBIT CARD PAYMENT NTUC',
      'CREDIT CARD ANNUAL FEE PAYMENT',
    ])
  })

  it('reads separate debit and credit columns', () => {
    const csv = [
      'Transaction Date,Reference,Debit Amount,Credit Amount',
      '03 Nov 2026,KOPITIAM,4.50,',
      '04 Nov 2026,CASHBACK,,2.00',
    ].join('\n')

    const result = readStatementCsv(csv)
    if (!result.ok) throw new Error(result.error)
    expect(result.value.lines.map(({ amountCents, kind }) => [amountCents, kind])).toEqual([
      [450, 'spend'],
      [200, 'refund'],
    ])
  })

  it('says why when it cannot read a file', () => {
    expect(readStatementCsv('')).toEqual({ ok: false, error: 'empty-statement' })
    expect(readStatementCsv('name,colour\nbob,blue')).toEqual({
      ok: false,
      error: 'unreadable-statement',
    })
    expect(readStatementCsv('Date,Description,Amount\nTotal,,0')).toEqual({
      ok: false,
      error: 'empty-statement',
    })
  })
})
