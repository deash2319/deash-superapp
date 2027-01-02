import { describe, expect, it } from 'vitest'
import { testScan } from './money-scan.fixture'
import {
  emptyScanForm,
  readItems,
  readScan,
  scanFormOf,
  withHad,
  withLine,
  withDiscount,
  withNewLine,
  withoutLine,
  withoutThere,
  withReceipt,
  withThere,
  type ScanForm,
} from './money-scan-form.entity'

const members = ['me', 'ash']
const empty = emptyScanForm({ meId: 'me', present: members, spentOn: '2026-12-12' })
const steamboat = scanFormOf(testScan())
const hadOf = (form: ScanForm) => form.lines.map(({ had }) => had)

describe('filling a receipt in', () => {
  it('starts with the two of you, you paying, and the usual service and GST', () => {
    expect(empty).toMatchObject({
      payer: { kind: 'member', id: 'me' },
      present: ['me', 'ash'],
      service: '10',
      gst: '9',
      lines: [],
    })
  })

  it('takes what was read from a photo, with everyone on every item', () => {
    let next = 0
    const form = withReceipt(
      empty,
      {
        description: 'Steamboat House',
        servicePercent: 0,
        gstPercent: null,
        lines: [
          { name: 'Set', amountCents: 4800 },
          { name: 'Voucher', amountCents: -500 },
        ],
      },
      () => `i${(next += 1)}`,
    )
    expect(form).toMatchObject({ description: 'Steamboat House', service: '0', gst: '9' })
    expect(form.lines).toEqual([
      { id: 'i1', name: 'Set', amount: '48.00', had: ['me', 'ash'] },
      { id: 'i2', name: 'Voucher', amount: '-5.00', had: ['me', 'ash'] },
    ])
  })

  it('adds, changes and removes a line', () => {
    const typed = withLine(withNewLine(empty, 'i1'), 'i1', { name: 'Tea' })
    expect(typed.lines).toEqual([{ id: 'i1', name: 'Tea', amount: '', had: ['me', 'ash'] }])
    expect(withoutLine(typed, 'i1').lines).toEqual([])
  })

  it('starts a discount with its minus', () => {
    expect(withDiscount(empty, 'i1').lines).toEqual([
      { id: 'i1', name: 'Discount', amount: '-', had: ['me', 'ash'] },
    ])
  })
})

describe('who was there and who had what', () => {
  it('puts someone new on every item, once', () => {
    const form = withThere(steamboat, ['kai', 'mei'])
    expect(form.present).toEqual(['me', 'ash', 'mei', 'jun', 'kai'])
    expect(hadOf(form)).toEqual([
      ['me', 'ash', 'mei', 'jun', 'kai'],
      ['me', 'mei', 'kai'],
      ['jun', 'kai'],
    ])
  })

  it('takes someone out, and what only they had goes back to everyone', () => {
    const form = withoutThere(steamboat, 'jun')
    expect(form.present).toEqual(['me', 'ash', 'mei'])
    expect(hadOf(form)).toEqual([
      ['me', 'ash', 'mei'],
      ['me', 'mei'],
      ['me', 'ash', 'mei'],
    ])
  })

  it('taps someone off an item and on again', () => {
    const off = withHad(steamboat, 'i2', 'me')
    expect(hadOf(off)[1]).toEqual(['mei'])
    expect(hadOf(withHad(off, 'i2', 'me'))[1]).toEqual(['mei', 'me'])
  })
})

describe('readItems', () => {
  it('adds service and GST, and leaves empty lines out', () => {
    const reading = readItems(withNewLine(steamboat, 'i4'))
    expect(reading).toMatchObject({ ok: true, extraCents: 1493, totalCents: 8993 })
    expect(reading.ok && reading.items).toHaveLength(3)
  })

  it('takes an empty percentage as none', () => {
    expect(readItems({ ...steamboat, service: '', gst: ' ' })).toMatchObject({ totalCents: 7500 })
  })

  it('says the one thing that is wrong', () => {
    const message = (form: ScanForm) => {
      const reading = readItems(form)
      return reading.ok ? null : reading.message
    }
    expect(message(empty)).toBe('Add at least one item.')
    expect(message(withLine(steamboat, 'i3', { amount: '' }))).toBe(
      'Each item needs a name and a price.',
    )
    expect(message({ ...steamboat, gst: '90' })).toBe('Service and GST go from 0 to 30%.')
    expect(message(withLine(steamboat, 'i3', { amount: '-100' }))).toBe(
      'The items have to come to more than $0.',
    )
  })
})

describe('readScan', () => {
  it('opens a saved receipt as it was', () => {
    const reading = readScan(steamboat, members)
    expect(reading).toMatchObject({
      ok: true,
      totalCents: 8993,
      bill: { items: testScan().items },
      parts: { us: { amountCents: 3777, otherOwesCents: 1439 } },
    })
  })

  it('says what is missing, one thing at a time', () => {
    const message = (form: ScanForm) => {
      const reading = readScan(form, members)
      return reading.ok ? null : reading.message
    }
    expect(message({ ...steamboat, description: ' ' })).toBe('Say where it was.')
    expect(message({ ...steamboat, lines: [] })).toBe('Add at least one item.')
    expect(message({ ...steamboat, present: ['me'] })).toBe('Add who else was there.')
    expect(message(withHad(steamboat, 'i3', 'jun'))).toBe('Tap who had Beer.')
    const allMine = { ...steamboat, lines: [{ ...steamboat.lines[0]!, had: ['me'] }] }
    expect(message(allMine)).toBe('Nobody owes anything for this yet.')
  })
})
