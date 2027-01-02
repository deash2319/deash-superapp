import { expect, it } from 'vitest'
import { placeLine, unsureLine } from './pins-place-line.entity'

it('says where a place is and what it costs, as far as that is known', () => {
  const place = { area: 'Kallang', city: 'Singapore', priceSgdCents: 3000 }
  expect(placeLine(place)).toBe('Kallang, $20–40')
  expect(placeLine({ ...place, priceSgdCents: 0 })).toBe('Kallang, free')
  expect(placeLine({ ...place, area: null, priceSgdCents: null })).toBe('Singapore')
})

it('lists what was guessed', () => {
  expect(unsureLine({ unsure: [] })).toBeNull()
  expect(unsureLine({ unsure: ['price'] })).toBe('Not sure about the price')
  expect(unsureLine({ unsure: ['price', 'address', 'hours'] })).toBe(
    'Not sure about the price, address and hours',
  )
})
