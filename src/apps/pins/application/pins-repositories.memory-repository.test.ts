import { expect, it } from 'vitest'
import { buildPlace } from '../domain/pins.builders'
import { createMemoryPinsRepositories } from './pins-repositories.memory-repository'

it('holds what it was given, and starts the rest empty', async () => {
  const rows = createMemoryPinsRepositories({ places: [buildPlace()] })
  expect(await rows.places.list()).toHaveLength(1)
  expect(await rows.visits.list()).toEqual([])
})
