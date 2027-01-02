import { expect, it } from 'vitest'
import { buildPlace } from './pins.builders'

it('builds a whole place with what was said changed', () => {
  expect(buildPlace({ name: 'MUTED.' })).toMatchObject({ name: 'MUTED.', country: 'SG' })
})
