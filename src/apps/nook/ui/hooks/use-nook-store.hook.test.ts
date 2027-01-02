import { renderHook } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import {
  attempt,
  copyFor,
  NOOK_ERROR_COPY,
  NOOK_UNEXPECTED_COPY,
  useNookStore,
} from './use-nook-store.hook'

it('needs the store around it', () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  expect(() => renderHook(useNookStore)).toThrow('needs <NookStore>')
})

it('turns a dropped connection into words', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  const dropped = await attempt(() => Promise.reject(new Error('offline')))
  expect(dropped).toEqual({ ok: false, error: 'unexpected' })
  expect(copyFor('unexpected')).toBe(NOOK_UNEXPECTED_COPY)
  expect(copyFor('already-yours')).toBe(NOOK_ERROR_COPY['already-yours'])
})
