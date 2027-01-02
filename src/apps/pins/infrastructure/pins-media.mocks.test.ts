import { expect, it } from 'vitest'
import { createSampleMedia, samplePhoto } from './pins-media.mocks'

it('draws the same photo for the same name', () => {
  expect(samplePhoto('2027/a.jpg')).toBe(samplePhoto('2027/a.jpg'))
  expect(samplePhoto('2027/a.jpg')).toMatch(/^data:image\/svg/)
})

it('shows sample photos and ones added since, and nothing it does not have', async () => {
  const media = createSampleMedia(['2027/a.jpg'])
  await media.save('2027/b.jpg', { mimeType: 'image/jpeg', base64: 'QUFB' })
  const urls = await media.urlsFor(['2027/a.jpg', '2027/b.jpg', '2027/c.jpg'])
  expect(Object.keys(urls)).toEqual(['2027/a.jpg', '2027/b.jpg'])
})
