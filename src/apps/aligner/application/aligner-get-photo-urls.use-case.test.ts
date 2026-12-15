import { describe, expect, it, vi } from 'vitest'
import { createMemoryPhotoRepository } from './aligner-photo.memory-repository'
import { getPhotoUrls } from './aligner-get-photo-urls.use-case'

const photos = () =>
  createMemoryPhotoRepository({
    seed: { 'p/left.jpg': 'blob:left', 'p/front.jpg': 'blob:front' },
    toUrl: String,
  })

describe('getPhotoUrls', () => {
  it('gives addresses for the photos asked for, leaving out missing ones', async () => {
    expect(await getPhotoUrls({ photos: photos() })(['p/left.jpg', 'p/gone.jpg'])).toEqual({
      'p/left.jpg': 'blob:left',
    })
  })

  it('asks the store once for all the photos, with each path once', async () => {
    const store = photos()
    const urlsFor = vi.spyOn(store, 'urlsFor')
    await getPhotoUrls({ photos: store })(['p/left.jpg', 'p/front.jpg', 'p/left.jpg'])
    expect(urlsFor).toHaveBeenCalledTimes(1)
    expect(urlsFor).toHaveBeenCalledWith(['p/left.jpg', 'p/front.jpg'])
  })

  it('asks the store nothing when no photos are asked for', async () => {
    const store = photos()
    const urlsFor = vi.spyOn(store, 'urlsFor')
    expect(await getPhotoUrls({ photos: store })([])).toEqual({})
    expect(urlsFor).not.toHaveBeenCalled()
  })
})
