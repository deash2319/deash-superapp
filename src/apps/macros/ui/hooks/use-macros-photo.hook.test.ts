import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { useMacrosPhoto } from './use-macros-photo.hook'

/** jsdom draws nothing, so stand in for the browser's image and canvas. */
let imageFails = false
let dataUrls: string[] = []
const drawn: { width: number; height: number }[] = []

class FakeImage {
  naturalWidth = 4000
  naturalHeight = 3000
  onload: (() => void) | null = null
  onerror: (() => void) | null = null
  set src(_url: string) {
    queueMicrotask(() => (imageFails ? this.onerror?.() : this.onload?.()))
  }
}

const realCreateElement = document.createElement.bind(document)

/** A canvas that records the size it was drawn at and hands back the next prepared JPEG. */
const fakeCanvas = () => {
  const canvas = {
    width: 0,
    height: 0,
    getContext: () => ({ drawImage: vi.fn() }),
    toDataURL: () => {
      drawn.push({ width: canvas.width, height: canvas.height })
      return dataUrls.shift() ?? 'data:image/jpeg;base64,'
    },
  }
  return canvas
}

beforeEach(() => {
  imageFails = false
  dataUrls = ['data:image/jpeg;base64,small']
  drawn.length = 0
  vi.stubGlobal('Image', FakeImage)
  URL.createObjectURL = vi.fn(() => 'blob:meal')
  URL.revokeObjectURL = vi.fn()
  vi.spyOn(document, 'createElement').mockImplementation(((tag: string) =>
    tag === 'canvas' ? fakeCanvas() : realCreateElement(tag)) as typeof document.createElement)
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

const file = new File(['x'], 'meal.jpg', { type: 'image/jpeg' })

it('shrinks a photo for the estimate (1024) and a thumbnail for the gallery (480)', async () => {
  dataUrls = ['data:image/jpeg;base64,small', 'data:image/jpeg;base64,thumb']
  const { result } = renderHook(() => useMacrosPhoto())
  await act(() => result.current.pick(file))
  expect(result.current.preview).toBe('blob:meal')
  expect(result.current.photo).toEqual({ mimeType: 'image/jpeg', base64: 'small' })
  expect(result.current.thumb).toEqual({ mimeType: 'image/jpeg', base64: 'thumb' })
  expect(result.current.isReading).toBe(false)
  expect(drawn).toEqual([
    { width: 1024, height: 768 },
    { width: 480, height: 360 },
  ])
})

it('reads when a photo from the phone was taken, from the file date', async () => {
  const old = new File(['x'], 'meal.jpg', {
    type: 'image/jpeg',
    lastModified: new Date(2026, 0, 2, 13).getTime(),
  })
  const { result } = renderHook(() => useMacrosPhoto())
  await act(() => result.current.pick(old))
  expect(result.current.takenAt).toEqual(new Date(2026, 0, 2, 13))
  act(() => result.current.clear())
  expect(result.current.takenAt).toBeNull()
  expect(result.current.thumb).toBeNull()
})

it('tries smaller once when the photo is still too big to send', async () => {
  dataUrls = [`data:image/jpeg;base64,${'a'.repeat(900_001)}`, 'data:image/jpeg;base64,smaller']
  const { result } = renderHook(() => useMacrosPhoto())
  await act(() => result.current.pick(file))
  expect(result.current.photo?.base64).toBe('smaller')
  expect(drawn[1]).toEqual({ width: 768, height: 576 })
})

it('says when a photo cannot be read', async () => {
  imageFails = true
  const { result } = renderHook(() => useMacrosPhoto())
  await act(() => result.current.pick(file))
  expect(result.current.photo).toBeNull()
  expect(result.current.error).toBe('Could not read that photo. Try another one.')
})

it('ignores a cancelled pick and clears a photo', async () => {
  const { result } = renderHook(() => useMacrosPhoto())
  await act(() => result.current.pick(undefined))
  expect(result.current.preview).toBeNull()
  await act(() => result.current.pick(file))
  act(() => result.current.clear())
  expect(result.current.preview).toBeNull()
  expect(result.current.photo).toBeNull()
  expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:meal')
})
