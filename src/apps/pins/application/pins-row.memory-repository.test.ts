import { expect, it } from 'vitest'
import { buildPlace } from '../domain/pins.builders'
import {
  createMemoryPlaceRepository,
  createMemoryRowRepository,
} from './pins-row.memory-repository'

it('adds, replaces, hides and brings back a row', async () => {
  const rows = createMemoryRowRepository([{ id: 'a', n: 1 }])
  expect(await rows.save({ id: 'a', n: 2 })).toEqual({ id: 'a', n: 2 })
  await rows.save({ id: 'b', n: 3 })
  await rows.softDelete('a')
  expect(await rows.list()).toEqual([{ id: 'b', n: 3 }])
  expect(await rows.findById('a')).toBeNull()
  expect(await rows.restore('a')).toBe(true)
  expect(await rows.restore('a')).toBe(false)
  expect(await rows.restore('nothing')).toBe(false)
  expect(await rows.findById('a')).toEqual({ id: 'a', n: 2 })
})

it('saves a change to a place only when nobody changed it first', async () => {
  const place = buildPlace()
  const places = createMemoryPlaceRepository([place])
  const mine = await places.saveIfSame({ ...place, name: 'Mine' })
  expect(mine).toMatchObject({ name: 'Mine' })
  expect(mine?.version).not.toBe(place.version)
  expect(await places.saveIfSame({ ...place, name: 'Theirs' })).toBeNull()
  expect((await places.findById(place.id))?.name).toBe('Mine')
})
