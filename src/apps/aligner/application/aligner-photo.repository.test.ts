import { describe, expect, it } from 'vitest'
import { blobToInlinePhoto, INLINE_PHOTO_MAX_BYTES, toBase64 } from './aligner-photo.repository'

describe('toBase64', () => {
  it('encodes bytes the same way as the standard encoder', () => {
    expect(toBase64(new TextEncoder().encode('hello'))).toBe('aGVsbG8=')
  })

  it('handles more bytes than one chunk', () => {
    const bytes = new Uint8Array(70_000).fill(65)
    expect(atob(toBase64(bytes))).toHaveLength(70_000)
  })
})

describe('blobToInlinePhoto', () => {
  it('keeps the file type and its bytes', async () => {
    const photo = new Blob(['hi'], { type: 'image/png' })
    expect(await blobToInlinePhoto(photo)).toEqual({ mimeType: 'image/png', base64: 'aGk=' })
  })

  it('calls a file with no type a JPEG', async () => {
    expect((await blobToInlinePhoto(new Blob(['hi'])))?.mimeType).toBe('image/jpeg')
  })

  it('leaves out a file over the limit', async () => {
    const big = new Blob([new Uint8Array(INLINE_PHOTO_MAX_BYTES + 1)])
    expect(await blobToInlinePhoto(big)).toBeNull()
  })
})
