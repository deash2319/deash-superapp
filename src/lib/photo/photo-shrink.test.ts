import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { shrinkPhoto, toDataUrl } from './photo-shrink'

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
  vi.spyOn(document, 'createElement').mockImplementation(((tag: string) =>
    tag === 'canvas' ? fakeCanvas() : realCreateElement(tag)) as typeof document.createElement)
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

const options = { maxSide: 1280, maxBase64: 10, fallbackSide: 800 }

it('draws the photo at the long side asked for, as JPEG base64', async () => {
  expect(await shrinkPhoto('blob:shot', options)).toEqual({
    mimeType: 'image/jpeg',
    base64: 'small',
  })
  expect(drawn).toEqual([{ width: 960, height: 1280, quality: 0.8 }])
})

it('tries once more, smaller and lower quality, when the first copy is too big', async () => {
  dataUrls = ['data:image/jpeg;base64,much-too-big', 'data:image/jpeg;base64,ok']
  expect((await shrinkPhoto('blob:shot', options)).base64).toBe('ok')
  expect(drawn[1]).toEqual({ width: 600, height: 800, quality: 0.6 })
})

it('fails when the photo cannot be read', async () => {
  imageFails = true
  await expect(shrinkPhoto('blob:shot', options)).rejects.toThrow('Could not read that photo')
})

it('turns a shrunk photo back into an address for a preview', () => {
  expect(toDataUrl({ mimeType: 'image/jpeg', base64: 'abc' })).toBe('data:image/jpeg;base64,abc')
})
