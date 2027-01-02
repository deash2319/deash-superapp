import { expect, it } from 'vitest'
import { countryName, currencyOf, flagOf, sortCountries, timeZoneOf } from './pins-country.entity'

it('knows a country by its code', () => {
  expect(countryName('KR')).toBe('South Korea')
  expect(flagOf('SG')).toBe('🇸🇬')
  expect(currencyOf('JP')).toBe('JPY')
  expect(timeZoneOf('JP')).toBe('Asia/Tokyo')
})

it('does not guess for a country it has no clock or currency for', () => {
  expect(timeZoneOf('US')).toBeNull()
  expect(currencyOf('BR')).toBeNull()
  expect(timeZoneOf('BR')).toBeNull()
})

it('puts home first, then the rest by name, each once', () => {
  expect(sortCountries(['KR', 'JP', 'SG', 'KR'])).toEqual(['SG', 'JP', 'KR'])
  expect(sortCountries([])).toEqual([])
})
