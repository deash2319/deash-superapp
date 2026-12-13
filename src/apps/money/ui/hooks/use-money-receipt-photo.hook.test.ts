import { renderHook } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { shrinkReceiptPhoto, useMoneyReceiptPhoto } from './use-money-receipt-photo.hook'

/** jsdom draws nothing, so stand in for the browser's image and canvas. */
let imageFails = false
let dataUrls: string[] = []
const drawn: { width: number; height: number; quality: number }[] = []

class FakeImage {
  naturalWidth = 3000
  naturalHeight = 4000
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
    toDataURL: (_type: string, quality: number) => {
      drawn.push({ width: canvas.width, height: canvas.height, quality })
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
  URL.createObjectURL = vi.fn(() => 'blob:receipt')
  URL.revokeObjectURL = vi.fn()
  vi.spyOn(document, 'createElement').mockImplementation(((tag: string) =>
    tag === 'canvas' ? fakeCanvas() : realCreateElement(tag)) as typeof document.createElement)
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

const file = new File(['x'], 'receipt.jpg', { type: 'image/jpeg' })

it('shrinks a receipt photo to a JPEG with a long side of 1600', async () => {
  expect(await shrinkReceiptPhoto(file)).toEqual({ mimeType: 'image/jpeg', base64: 'small' })
  expect(drawn).toEqual([{ width: 1200, height: 1600, quality: 0.8 }])
  expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:receipt')
})

it('tries smaller once when the photo is still too big to send', async () => {
  dataUrls = [`data:image/jpeg;base64,${'a'.repeat(900_001)}`, 'data:image/jpeg;base64,smaller']
  const photo = await shrinkReceiptPhoto(file)
  expect(photo?.base64).toBe('smaller')
  expect(drawn[1]).toEqual({ width: 900, height: 1200, quality: 0.6 })
})

it('gives nothing back for a file that is not a picture', async () => {
  imageFails = true
  expect(await shrinkReceiptPhoto(file)).toBeNull()
  expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:receipt')
})

it('hands the same shrink to every render', () => {
  const { result, rerender } = renderHook(() => useMoneyReceiptPhoto())
  const first = result.current
  rerender()
  expect(result.current).toBe(first)
  expect(first).toBe(shrinkReceiptPhoto)
})
