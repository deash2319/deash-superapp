import { expect, it } from 'vitest'
import { spineHeight, spineWidth } from './nook-spine.entity'

it('stands thicker for a longer book, within reason', () => {
  expect(spineWidth(412)).toBeGreaterThan(spineWidth(268))
  expect(spineWidth(40)).toBe(28)
  expect(spineWidth(1500)).toBe(64)
  expect(spineWidth(null)).toBe(spineWidth(300))
})

it('is always as tall for the same book', () => {
  expect(spineHeight('abc')).toBe(spineHeight('abc'))
  expect(spineHeight('abc')).not.toBe(spineHeight('abd'))
})
