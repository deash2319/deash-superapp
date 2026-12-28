import { act, renderHook } from '@testing-library/react'
import { beforeEach, expect, it } from 'vitest'
import { REST_LENGTHS_KEY, useRestLengths } from './use-fitness-rest-lengths.hook'

beforeEach(() => localStorage.clear())

it("remembers each exercise's rest on this phone, and falls back otherwise", () => {
  const { result } = renderHook(() => useRestLengths())
  expect(result.current.lengthFor('squat', 90)).toBe(90)
  act(() => result.current.remember('squat', 180))
  expect(result.current.lengthFor('squat', 90)).toBe(180)
  expect(result.current.lengthFor('curl', 60)).toBe(60)
  expect(JSON.parse(localStorage.getItem(REST_LENGTHS_KEY)!)).toEqual({ squat: 180 })
  expect(renderHook(() => useRestLengths()).result.current.lengthFor('squat', 90)).toBe(180)
})

it('ignores a broken store', () => {
  localStorage.setItem(REST_LENGTHS_KEY, '{"squat":"long"}')
  expect(renderHook(() => useRestLengths()).result.current.lengthFor('squat', 90)).toBe(90)
})
