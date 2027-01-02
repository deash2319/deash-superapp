import { expect, it } from 'vitest'
import { areaFor, SINGAPORE_AREAS } from './pins-area.entity'

it.each([
  ['Bussorah Street', 1.3012, 103.8601, 'Kampong Glam'],
  ['Robertson Quay', 1.2913, 103.841, 'Robertson & Clarke Quay'],
  ['Yishun', 1.4264, 103.8384, 'Yishun & Sembawang'],
  ['Stanley Street', 1.2805, 103.848, 'Tanjong Pagar & Telok Ayer'],
  ['Circular Road', 1.2874, 103.849, 'Raffles Place & Boat Quay'],
  ['Lavender Street', 1.3147, 103.8595, 'Jalan Besar & Lavender'],
  ['Joo Chiat Road', 1.3136, 103.8995, 'Katong & Joo Chiat'],
  ['Kampong Bugis', 1.306, 103.8661, 'Kallang'],
])('puts %s in the area we would say', (_street, latitude, longitude, area) => {
  expect(areaFor({ latitude, longitude })).toEqual({ area, isUnsure: false })
})

it('is unsure halfway between two', () => {
  expect(areaFor({ latitude: 1.301, longitude: 103.8574 }).isUnsure).toBe(true)
})

it('has 34 areas, each once', () => {
  expect(new Set(SINGAPORE_AREAS).size).toBe(34)
  expect(SINGAPORE_AREAS).toHaveLength(34)
})
