import { describe, expect, it } from 'vitest'
import { createMemoryPhotoRepository, readDataUrl } from './aligner-photo.memory-repository'

describe('memory photo repository', () => {
  it('gives the address of a photo it started with', async () => {
    const photos = createMemoryPhotoRepository({ seed: { 'a.jpg': 'url-a' }, toUrl: () => '' })
    expect(await photos.urlsFor(['a.jpg'])).toEqual({ 'a.jpg': 'url-a' })
  })

  it('turns a saved photo into an address', async () => {
    const photos = createMemoryPhotoRepository({ toUrl: (photo) => `blob:${photo.size}` })
    await photos.save('b.jpg', new Blob(['abc']))
    expect(await photos.urlsFor(['b.jpg'])).toEqual({ 'b.jpg': 'blob:3' })
  })

  it('leaves out a photo that is not there', async () => {
    const photos = createMemoryPhotoRepository({ toUrl: () => '' })
    expect(await photos.urlsFor(['missing.jpg'])).toEqual({})
  })
})

describe('memory photo repository read', () => {
  it('reads back the bytes of a saved photo', async () => {
    const photos = createMemoryPhotoRepository({ toUrl: () => 'blob:x' })
    await photos.save('b.jpg', new Blob(['hi'], { type: 'image/jpeg' }))
    expect(await photos.read('b.jpg')).toEqual({ mimeType: 'image/jpeg', base64: 'aGk=' })
  })

  it('reads a sample photo from its data address', async () => {
    const photos = createMemoryPhotoRepository({
      seed: { 'a.svg': 'data:image/svg+xml,%3Csvg%2F%3E' },
      toUrl: () => '',
    })
    expect(await photos.read('a.svg')).toEqual({
      mimeType: 'image/svg+xml',
      base64: btoa('<svg/>'),
    })
  })

  it('gives null for a missing photo or an address it cannot read', async () => {
    const photos = createMemoryPhotoRepository({ seed: { 'c.jpg': 'blob:x' }, toUrl: () => '' })
    expect(await photos.read('missing.jpg')).toBeNull()
    expect(await photos.read('c.jpg')).toBeNull()
  })
})

describe('readDataUrl', () => {
  it('keeps a base64 body as it is', () => {
    expect(readDataUrl('data:image/png;base64,aGk=')).toEqual({
      mimeType: 'image/png',
      base64: 'aGk=',
    })
  })
})
