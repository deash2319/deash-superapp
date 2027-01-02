import { describe, expect, it, vi } from 'vitest'
import { locate, markUnsure, settleArea, settlePrice } from './pins-place-facts'
import type { AddressFinder } from './pins.ports'

const ASKED = {
  name: 'Ceres',
  country: 'SG',
  city: 'Singapore',
  address: '18A Circular Road',
  postalCode: '049374',
}
const FOUND = {
  address: '18A CIRCULAR RD',
  postalCode: '049374',
  latitude: 1.2874,
  longitude: 103.849,
}

it('adds and takes off marks, each once', () => {
  expect(markUnsure(['price', 'area'], { price: true, area: false, hours: true })).toEqual([
    'price',
    'hours',
  ])
})

describe('locate', () => {
  it('goes by postal code in Singapore and keeps the address as we wrote it', async () => {
    const findAddress = vi.fn<AddressFinder>(async () => ({ ok: true, value: [FOUND] }))
    expect(await locate({ findAddress })(ASKED)).toEqual({
      address: '18A Circular Road',
      postalCode: '049374',
      latitude: 1.2874,
      longitude: 103.849,
    })
    expect(findAddress).toHaveBeenCalledExactlyOnceWith({ country: 'SG', words: '049374' })
  })

  it('tries the next best words, abroad by name', async () => {
    const findAddress = vi.fn<AddressFinder>(async ({ words }) => ({
      ok: true,
      value: words.startsWith('Ceres') ? [FOUND] : [],
    }))
    const abroad = { ...ASKED, country: 'JP', city: 'Kyoto', postalCode: null }
    expect((await locate({ findAddress })(abroad)).latitude).toBe(1.2874)
    expect(findAddress.mock.calls.map(([query]) => query.words)).toEqual([
      '18A Circular Road, Kyoto',
      'Ceres, Kyoto',
    ])
  })

  it('leaves the address alone when the map is down', async () => {
    const findAddress: AddressFinder = async () => ({ ok: false, error: 'failed' })
    expect(await locate({ findAddress })(ASKED)).toEqual({
      address: '18A Circular Road',
      postalCode: '049374',
      latitude: null,
      longitude: null,
    })
  })
})

describe('settleArea', () => {
  const sg = { country: 'SG', city: 'Singapore', latitude: 1.2874, longitude: 103.849 }

  it('works it out in Singapore, whatever was said', () => {
    expect(settleArea(sg, 'Downtown', [])).toEqual({
      area: 'Raffles Place & Boat Quay',
      isUnsure: false,
    })
  })

  it('takes only an area from the list when there is no point', () => {
    const lost = { ...sg, latitude: null, longitude: null }
    expect(settleArea(lost, 'Downtown', [])).toEqual({ area: null, isUnsure: true })
    expect(settleArea(lost, 'Orchard', [])).toEqual({ area: 'Orchard', isUnsure: true })
  })

  it('reuses the spelling a city already has', () => {
    const seoul = { country: 'KR', city: 'Seoul', latitude: 37, longitude: 127 }
    const others = [{ country: 'KR', city: 'Seoul', area: 'Seongsu' }]
    expect(settleArea(seoul, 'seong-su', others).area).toBe('Seongsu')
    expect(settleArea(seoul, 'Hannam', others)).toEqual({ area: 'Hannam', isUnsure: false })
    expect(settleArea(seoul, null, others)).toEqual({ area: null, isUnsure: true })
  })
})

describe('settlePrice', () => {
  it('keeps SGD as it is and converts the rest from the middle', async () => {
    const toSgd = vi.fn(async () => 1287)
    expect(await settlePrice({ toSgd })({ low: 9.5, high: 20, currency: 'SGD' })).toEqual({
      priceLowCents: 950,
      priceHighCents: 2000,
      currency: 'SGD',
      priceSgdCents: 1475,
    })
    expect(toSgd).not.toHaveBeenCalled()
    const yen = await settlePrice({ toSgd })({ low: 1200, high: 1800, currency: 'JPY' })
    expect(toSgd).toHaveBeenCalledWith(150_000, 'JPY')
    expect(yen.priceSgdCents).toBe(1287)
  })

  it('has no price when none was given', async () => {
    expect(await settlePrice({ toSgd: async () => null })(null)).toMatchObject({
      priceLowCents: null,
      priceSgdCents: null,
    })
  })
})
