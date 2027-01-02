import { expect, it } from 'vitest'
import { isSamePlace, plainName } from './pins-same-place.entity'

const SLOW = {
  name: 'Slow Bakes',
  country: 'SG',
  city: 'Singapore',
  postalCode: null,
  latitude: 1.2913,
  longitude: 103.841,
  googlePlaceId: null,
}

it('matches names as people do', () => {
  expect(plainName('Café  Crème!')).toBe('cafecreme')
  expect(plainName('스타일 커피')).toBe(plainName('스타일커피'))
})

it('knows one place written two ways', () => {
  expect(isSamePlace(SLOW, { ...SLOW, name: 'SLOW BAKES', latitude: 1.2915 })).toBe(true)
  expect(isSamePlace(SLOW, { ...SLOW, name: 'Quick Bakes' })).toBe(false)
})

it('keeps two outlets apart', () => {
  expect(isSamePlace(SLOW, { ...SLOW, latitude: 1.4264, longitude: 103.8384 })).toBe(false)
})

it('goes by the Google id when both have one', () => {
  const a = { ...SLOW, googlePlaceId: 'x' }
  expect(isSamePlace(a, { ...a, name: 'Slow Bakes Cafe' })).toBe(true)
  expect(isSamePlace(a, { ...a, googlePlaceId: 'y' })).toBe(false)
})

it('falls back to the postal code, then the city, when a location is missing', () => {
  const lost = { ...SLOW, latitude: null, longitude: null }
  expect(isSamePlace(SLOW, lost)).toBe(true)
  expect(isSamePlace({ ...SLOW, postalCode: '1' }, { ...lost, postalCode: '2' })).toBe(false)
  expect(isSamePlace(SLOW, { ...lost, city: 'Johor Bahru' })).toBe(false)
  expect(isSamePlace(SLOW, { ...lost, country: 'MY' })).toBe(false)
})
