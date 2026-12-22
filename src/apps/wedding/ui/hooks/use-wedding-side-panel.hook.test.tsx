import { act, renderHook } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { useWeddingSidePanel } from './use-wedding-side-panel.hook'

it('opens a row, and another straight away when nothing is unsaved', () => {
  const { result } = renderHook(() => useWeddingSidePanel())
  act(() => result.current.pick('a'))
  expect(result.current.openKey).toBe('a')
  act(() => result.current.pick('b'))
  expect(result.current.openKey).toBe('b')
})

it('asks before leaving unsaved changes, and keeps or drops them', () => {
  const { result } = renderHook(() => useWeddingSidePanel({ initialOpen: 'a' }))
  act(() => result.current.setIsDirty(true))
  act(() => result.current.pick('b'))
  expect(result.current.isAsking).toBe(true)
  expect(result.current.openKey).toBe('a')

  act(() => result.current.keepEditing())
  expect(result.current.isAsking).toBe(false)
  act(() => result.current.pick('b'))
  act(() => result.current.discard())
  expect(result.current.openKey).toBe('b')
  expect(result.current.isDirty).toBe(false)
})

it('closes, tells the screen, and puts focus back on the row', () => {
  const row = document.createElement('button')
  row.id = 'row-a'
  document.body.append(row)
  const onClosed = vi.fn()
  const { result } = renderHook(() => useWeddingSidePanel({ onClosed }))
  act(() => result.current.pick('a', 'row-a'))
  act(() => result.current.close())
  expect(result.current.openKey).toBeNull()
  expect(onClosed).toHaveBeenCalled()
  expect(row).toHaveFocus()
  row.remove()
})
