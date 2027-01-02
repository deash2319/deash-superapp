import { expect, it } from 'vitest'
import { coverOf } from './pins-still.entity'

const still = (id: string, position: number, placeId = 'p') => ({
  id,
  placeId,
  path: `2027/${id}.jpg`,
  position,
})

it('uses the cover that was picked, or the first still until then', () => {
  const stills = [still('b', 2), still('a', 1), still('x', 1, 'other')]
  expect(coverOf({ id: 'p', coverStillId: 'b' }, stills)?.id).toBe('b')
  expect(coverOf({ id: 'p', coverStillId: null }, stills)?.id).toBe('a')
  expect(coverOf({ id: 'p', coverStillId: 'gone' }, stills)?.id).toBe('a')
  expect(coverOf({ id: 'empty', coverStillId: null }, stills)).toBeNull()
})
