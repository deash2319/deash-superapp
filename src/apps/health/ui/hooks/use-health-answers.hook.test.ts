import { act, renderHook } from '@testing-library/react'
import { beforeEach, expect, it } from 'vitest'
import { useHealthAnswers } from './use-health-answers.hook'

beforeEach(() => localStorage.clear())

it('remembers an answer in this browser, and takes it back', () => {
  const { result } = renderHook(() => useHealthAnswers())
  act(() => result.current.answer('2026-12-28', 'all'))
  expect(renderHook(() => useHealthAnswers()).result.current.answers).toEqual({
    '2026-12-28': 'all',
  })
  act(() => result.current.answer('2026-12-28', null))
  expect(renderHook(() => useHealthAnswers()).result.current.answers).toEqual({})
})

it('ignores anything else it finds there', () => {
  localStorage.setItem('health:day-answers', '{"2026-12-28":"maybe"}')
  expect(renderHook(() => useHealthAnswers()).result.current.answers).toEqual({})
  localStorage.setItem('health:day-answers', 'not json')
  expect(renderHook(() => useHealthAnswers()).result.current.answers).toEqual({})
})
