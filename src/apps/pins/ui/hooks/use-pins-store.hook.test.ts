import { renderHook } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { attempt, copyFor, PINS_UNEXPECTED_COPY, usePinsStore } from './use-pins-store.hook'

it('needs a store around it', () => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
  expect(() => renderHook(() => usePinsStore())).toThrow('PinsStore')
})

it('turns a dropped connection into a failure with words', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
  const dropped = await attempt(async () => Promise.reject(new Error('offline')))
  expect(dropped).toEqual({ ok: false, error: 'unexpected' })
  expect(copyFor('unexpected')).toBe(PINS_UNEXPECTED_COPY)
  expect(copyFor('not-found')).toMatch(/gone/)
})
