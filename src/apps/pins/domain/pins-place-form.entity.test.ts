import { describe, expect, it } from 'vitest'
import {
  dayText,
  formOf,
  hasAreaList,
  isSameForm,
  readDay,
  readForm,
} from './pins-place-form.entity'
import { editOf } from './pins-place.entity'
import { buildPlace } from './pins.builders'

describe('readDay', () => {
  it.each([
    ['8am–2:30pm', [{ open: '08:00', close: '14:30' }]],
    ['8 am to 2.30 pm', null],
    [
      '11:30-15:00, 6pm - midnight',
      [
        { open: '11:30', close: '15:00' },
        { open: '18:00', close: '00:00' },
      ],
    ],
    ['12pm–12am', [{ open: '12:00', close: '00:00' }]],
    ['Closed', []],
    ['all day', [{ open: '00:00', close: '00:00' }]],
  ])('reads "%s"', (text, spans) => {
    expect(readDay(text)).toEqual(spans ?? [{ open: '08:00', close: '14:30' }])
  })

  it('knows nothing from nothing, and says when it cannot read', () => {
    expect(readDay(' ')).toBe('unknown')
    for (const text of ['8am', 'lunch', '25:00-26:00', '8am-', '8am-9am-10am', '13pm-2pm']) {
      expect(readDay(text)).toBe('wrong')
    }
  })

  it('reads back what it shows', () => {
    const spans = [
      { open: '11:30', close: '15:00' },
      { open: '18:00', close: '00:00' },
    ]
    expect(readDay(dayText(spans))).toEqual(spans)
    expect(dayText([])).toBe('Closed')
    expect(dayText(undefined)).toBe('')
  })
})

describe('readForm', () => {
  const place = buildPlace({
    unsure: ['price', 'address', 'hours'],
    warnings: ['Cash only', 'Long queue'],
    hours: { mon: [{ open: '08:00', close: '17:00' }], tue: [] },
  })

  it('gives back the same place when nothing was typed', () => {
    const form = formOf(place)
    expect(isSameForm(form, formOf(place))).toBe(true)
    expect(readForm(form, place)).toEqual({ ok: true, edit: editOf(place) })
  })

  it('takes away the guesses a person settled, and no others', () => {
    const form = { ...formOf(place), priceLow: '12', priceHigh: '$18.50' }
    expect(readForm(form, place)).toMatchObject({
      ok: true,
      edit: { price: { low: 12, high: 18.5, currency: 'SGD' }, unsure: ['address', 'hours'] },
    })
  })

  it('takes one amount as the whole price, and none as not known', () => {
    const form = formOf(place)
    expect(readForm({ ...form, priceLow: '12', priceHigh: '' }, place)).toMatchObject({
      edit: { price: { low: 12, high: 12 } },
    })
    expect(readForm({ ...form, priceLow: '', priceHigh: '' }, place)).toMatchObject({
      edit: { price: null },
    })
  })

  it('moves the place to See with its kind', () => {
    expect(readForm({ ...formOf(place), kind: 'museum' }, place)).toMatchObject({
      edit: { section: 'see', kind: 'museum' },
    })
  })

  it('names every field that needs another look', () => {
    const form = formOf(place)
    const wrong = { ...form, name: ' ', priceLow: '20', priceHigh: '10' }
    const hours = { ...form.hours, wed: 'sometimes' }
    expect(readForm({ ...wrong, hours }, place)).toEqual({
      ok: false,
      problems: ['price', 'hours', 'name'],
    })
    expect(readForm({ ...form, name: 'x'.repeat(200) }, place)).toEqual({
      ok: false,
      problems: ['other'],
    })
  })
})

it('has a list of areas at home only', () => {
  expect(hasAreaList('SG')).toBe(true)
  expect(hasAreaList('KR')).toBe(false)
})
