import { expect, it } from 'vitest'
import { ALL_KINDS, KIND_LABELS, UNSURE_FIELDS, UNSURE_LABELS } from './pins.constants'

it('has a label for every kind and every field that can be a guess', () => {
  expect(Object.keys(KIND_LABELS)).toEqual([...ALL_KINDS])
  expect(Object.keys(UNSURE_LABELS)).toEqual([...UNSURE_FIELDS])
})
