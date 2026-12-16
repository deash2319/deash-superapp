import { expect, it } from 'vitest'
import { createMemoryPhotoBucket } from './photo-bucket.memory-repository'

it('keeps a photo and shows it as a data address, skipping paths it does not have', async () => {
  const photos = createMemoryPhotoBucket()
  await photos.save('2026/n1.jpg', { mimeType: 'image/jpeg', base64: 'abc' })
  expect(await photos.urlsFor(['2026/n1.jpg', 'missing.jpg'])).toEqual({
    '2026/n1.jpg': 'data:image/jpeg;base64,abc',
  })
})
