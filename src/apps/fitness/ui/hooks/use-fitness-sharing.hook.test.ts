import { act, renderHook } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { toast } from '@/lib/ui/toast'
import { createTestFriendsApp, sampleCard } from '../fitness-friend-test-app'
import { useSharing } from './use-fitness-sharing.hook'

const START = { isPaused: false, items: ['protein' as const] }

it('switches items on and off and saves the whole choice', async () => {
  const app = createTestFriendsApp()
  const { result } = renderHook(() => useSharing(app, START))
  await act(() => result.current.setItem('fat', true))
  expect(app.saveSharing).toHaveBeenLastCalledWith({ isPaused: false, items: ['protein', 'fat'] })
  await act(() => result.current.setItem('protein', false))
  expect(result.current.sharing.items).toEqual(['fat'])
  await act(() => result.current.setPaused(true))
  expect(app.saveSharing).toHaveBeenLastCalledWith({ isPaused: true, items: ['fat'] })
})

it('puts a switch back and says so when it was not saved', async () => {
  const error = vi.spyOn(toast, 'error').mockReturnValue(1)
  const saveSharing = vi.fn(() => Promise.reject(new TypeError('offline')))
  const { result } = renderHook(() => useSharing(createTestFriendsApp({ saveSharing }), START))
  await act(() => result.current.setItem('protein', false))
  expect(result.current.sharing).toEqual(START)
  expect(error).toHaveBeenCalledWith(expect.stringContaining('not saved'))
})

it('makes the preview when asked, and null when that fails', async () => {
  const preview = vi
    .fn()
    .mockResolvedValueOnce(sampleCard({ name: 'Deon' }))
    .mockRejectedValueOnce(new Error('down'))
  const { result } = renderHook(() => useSharing(createTestFriendsApp({ preview }), START))
  expect(result.current.preview).toBeUndefined()
  await act(() => result.current.loadPreview())
  expect(result.current.preview).toMatchObject({ name: 'Deon' })
  await act(() => result.current.loadPreview())
  expect(result.current.preview).toBeNull()
})
