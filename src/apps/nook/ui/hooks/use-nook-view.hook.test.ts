import { act, renderHook } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { useNookView } from './use-nook-view.hook'

beforeEach(() => localStorage.clear())

it('remembers the view on this device, for each screen', () => {
  const { result } = renderHook(() => useNookView('library'))
  expect(result.current[0]).toBe(false)
  act(() => result.current[1](true))
  expect(result.current[0]).toBe(true)
  expect(renderHook(() => useNookView('library')).result.current[0]).toBe(true)
  expect(renderHook(() => useNookView('notes')).result.current[0]).toBe(false)
})

it('still works where storage is refused', () => {
  const refuse = () => {
    throw new Error('refused')
  }
  vi.stubGlobal('localStorage', { getItem: refuse, setItem: refuse })
  const { result } = renderHook(() => useNookView('library'))
  act(() => result.current[1](true))
  expect(result.current[0]).toBe(true)
  vi.unstubAllGlobals()
})
