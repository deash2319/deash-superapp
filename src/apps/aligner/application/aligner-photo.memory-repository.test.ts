import { describe, expect, it } from 'vitest'
import { createMemoryPhotoRepository } from './aligner-photo.memory-repository'

describe('memory photo repository', () => {
  it('gives the address of a photo it started with', async () => {
    const photos = createMemoryPhotoRepository({ seed: { 'a.jpg': 'url-a' }, toUrl: () => '' })
    expect(await photos.urlFor('a.jpg')).toBe('url-a')
  })

  it('turns a saved photo into an address', async () => {
    const photos = createMemoryPhotoRepository({ toUrl: (photo) => `blob:${photo.size}` })
    await photos.save('b.jpg', new Blob(['abc']))
    expect(await photos.urlFor('b.jpg')).toBe('blob:3')
  })

  it('returns null for a photo that is not there', async () => {
    const photos = createMemoryPhotoRepository({ toUrl: () => '' })
    expect(await photos.urlFor('missing.jpg')).toBeNull()
  })
})
