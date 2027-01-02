import { expect, it, vi } from 'vitest'
import { editOf } from '../domain/pins-place.entity'
import { buildPlace } from '../domain/pins.builders'
import { editPlace } from './pins-edit-place.use-case'
import { createMemoryPlaceRepository } from './pins-row.memory-repository'
import type { AddressFinder } from './pins.ports'

const place = buildPlace({ unsure: ['price', 'address'] })
const build = (find: AddressFinder = async () => ({ ok: true, value: [] })) => {
  const findAddress = vi.fn(find)
  const places = createMemoryPlaceRepository([place])
  const now = () => new Date('2027-02-01T00:00:00Z')
  return { findAddress, edit: editPlace({ places, findAddress, toSgd: async () => null, now }) }
}
const input = (change: Partial<ReturnType<typeof editOf>>) => ({
  id: place.id,
  version: place.version,
  edit: { ...editOf(place), ...change },
})
const LAVENDER = { address: '', postalCode: '338794', latitude: 1.3147, longitude: 103.8595 }

it('saves a correction without asking the map again', async () => {
  const { edit, findAddress } = build()
  const saved = await edit(
    input({ price: { low: 30, high: 40, currency: 'SGD' }, unsure: ['address'] }),
  )
  expect(saved).toMatchObject({
    ok: true,
    value: { priceSgdCents: 3500, unsure: ['address'], area: place.area, latitude: place.latitude },
  })
  expect(findAddress).not.toHaveBeenCalled()
})

it('finds a new address and works out its area', async () => {
  const { edit } = build(async () => ({ ok: true, value: [LAVENDER] }))
  expect(await edit(input({ address: '114 Lavender Street', postalCode: '338794' }))).toMatchObject(
    {
      value: { area: 'Jalan Besar & Lavender', latitude: 1.3147, unsure: ['price'] },
    },
  )
})

it('keeps an area a person picked', async () => {
  const { edit } = build(async () => ({ ok: true, value: [LAVENDER] }))
  expect(await edit(input({ postalCode: '338794', area: 'Kallang' }))).toMatchObject({
    value: { area: 'Kallang' },
  })
})

it('marks an address the map does not know', async () => {
  const { edit } = build()
  expect(await edit(input({ address: 'Somewhere', postalCode: null, unsure: [] }))).toMatchObject({
    value: { latitude: null, unsure: ['area', 'address'] },
  })
})

it('dates the hours only when they changed', async () => {
  const same = await build().edit(input({}))
  expect(same).toMatchObject({ value: { hoursCheckedOn: null } })
  expect(await build().edit(input({ hours: { mon: [] } }))).toMatchObject({
    value: { hoursCheckedOn: '2027-02-01' },
  })
})

it('never writes over a change it has not seen', async () => {
  const { edit } = build()
  expect(await edit({ ...input({}), version: 'old' })).toEqual({
    ok: false,
    error: 'changed-meanwhile',
  })
  expect(await edit({ ...input({}), id: '00000000-0000-4000-8000-00000000ffff' })).toEqual({
    ok: false,
    error: 'not-found',
  })
  expect(await edit(input({ name: ' ' }))).toEqual({ ok: false, error: 'invalid-input' })
})
