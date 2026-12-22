import { act, renderHook, waitFor } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { estimateMealAction } from '../../server/macros.actions'
import type { MealEstimate } from '../../server/macros.container'
import { useMacrosPhotoBatch } from './use-macros-photo-batch.hook'

vi.mock('../../server/macros.actions', () => ({ estimateMealAction: vi.fn() }))
vi.mock('@/lib/photo/photo-shrink', () => ({
  loadImage: vi.fn(async () => ({ naturalWidth: 400, naturalHeight: 300 })),
  shrinkImage: vi.fn(() => ({ mimeType: 'image/jpeg', base64: 'small' })),
  squareJpeg: vi.fn(() => ({ mimeType: 'image/jpeg', base64: 'thumb' })),
}))
const takenAt = vi.hoisted(() => ({ value: null as Date | null }))
vi.mock('@/lib/photo/photo-taken-at', () => ({
  readPhotoTakenAt: vi.fn(async () => takenAt.value),
}))

const ESTIMATE: MealEstimate = {
  isFood: true,
  name: 'Chicken rice',
  items: [],
  nutrition: { calories: 600, proteinG: 30, carbsG: 70, fatG: 20 },
  caloriesLow: 500,
  caloriesHigh: 700,
  confidence: 'medium',
  checkTip: '',
  foodBox: null,
}

const photo = (name: string) => new File(['x'], name, { type: 'image/jpeg' })
const options = { openedFor: '2026-12-22', today: '2026-12-22', oldest: '2026-12-09' }

beforeEach(() => {
  vi.clearAllMocks()
  takenAt.value = null
  let count = 0
  vi.stubGlobal('URL', {
    ...URL,
    createObjectURL: vi.fn(() => `blob:${(count += 1)}`),
    revokeObjectURL: vi.fn(),
  })
})

it('counts each photo in turn and fills in its name, meal and numbers', async () => {
  takenAt.value = new Date(2026, 11, 21, 12, 30)
  vi.mocked(estimateMealAction).mockResolvedValue({ ok: true, value: ESTIMATE })
  const { result } = renderHook(() => useMacrosPhotoBatch(options))
  act(() => result.current.add([photo('a.jpg'), photo('b.jpg')]))
  expect(result.current.rows).toHaveLength(2)
  expect(result.current.isBusy).toBe(true)
  await waitFor(() => expect(result.current.ready).toHaveLength(2))
  expect(result.current.rows[0]).toMatchObject({
    status: 'ready',
    values: { name: 'Chicken rice', meal: 'lunch', nutrition: ESTIMATE.nutrition },
    eatenOn: '2026-12-21',
    confidence: 'medium',
  })
  expect(estimateMealAction).toHaveBeenCalledTimes(2)
  expect(estimateMealAction).toHaveBeenCalledWith({
    text: '',
    photo: { mimeType: 'image/jpeg', base64: 'small' },
  })
  expect(result.current.isBusy).toBe(false)
})

it('marks a photo the AI could not count, and counts it again on retry', async () => {
  vi.mocked(estimateMealAction).mockResolvedValueOnce({ ok: false, error: 'ai-busy' })
  const { result } = renderHook(() => useMacrosPhotoBatch(options))
  act(() => result.current.add([photo('a.jpg')]))
  await waitFor(() => expect(result.current.rows[0]?.status).toBe('failed'))
  expect(result.current.rows[0]?.error).toMatch(/busy/)
  vi.mocked(estimateMealAction).mockResolvedValueOnce({ ok: true, value: ESTIMATE })
  act(() => result.current.retry(result.current.rows[0]!))
  await waitFor(() => expect(result.current.rows[0]?.status).toBe('ready'))
})

it('keeps to ten photos and says how many were left out', () => {
  vi.mocked(estimateMealAction).mockReturnValue(new Promise(() => {}))
  const { result } = renderHook(() => useMacrosPhotoBatch(options))
  act(() => result.current.add(Array.from({ length: 12 }, (_, i) => photo(`${i}.jpg`))))
  expect(result.current.rows).toHaveLength(10)
  expect(result.current.skipped).toBe(2)
  expect(result.current.isFull).toBe(true)
})

it('edits, removes and clears photos, letting go of their previews', async () => {
  vi.mocked(estimateMealAction).mockResolvedValue({ ok: true, value: ESTIMATE })
  const { result } = renderHook(() => useMacrosPhotoBatch(options))
  act(() => result.current.add([photo('a.jpg'), photo('b.jpg')]))
  await waitFor(() => expect(result.current.ready).toHaveLength(2))
  const [first, second] = result.current.rows
  act(() =>
    result.current.edit(first!.key, { ...first!.values!, name: 'Duck rice', meal: 'dinner' }),
  )
  expect(result.current.rows[0]?.values).toMatchObject({ name: 'Duck rice', meal: 'dinner' })
  expect(result.current.thumbnail(first!.key)).toEqual({ mimeType: 'image/jpeg', base64: 'thumb' })
  act(() => result.current.remove(second!.key))
  expect(result.current.rows).toHaveLength(1)
  expect(URL.revokeObjectURL).toHaveBeenCalledWith(second!.preview)
  act(() => result.current.clear())
  expect(result.current.rows).toEqual([])
  expect(result.current.thumbnail(first!.key)).toBeNull()
})

it('says when a photo cannot be read', async () => {
  const { loadImage } = await import('@/lib/photo/photo-shrink')
  vi.mocked(loadImage).mockRejectedValueOnce(new Error('bad'))
  const { result } = renderHook(() => useMacrosPhotoBatch(options))
  act(() => result.current.add([photo('a.jpg')]))
  await waitFor(() => expect(result.current.rows[0]?.status).toBe('failed'))
  expect(estimateMealAction).not.toHaveBeenCalled()
})
