import { describe, expect, it } from 'vitest'
import { createSupabaseFake } from '../../../../test/supabase-fake'
import {
  ALIGNER_PHOTO_BUCKET,
  createSupabasePhotoRepository,
  PHOTO_URL_SECONDS,
} from './aligner-photo.supabase-repository'

const setup = (answers = {}) => {
  const fake = createSupabaseFake(answers)
  return { fake, photos: createSupabasePhotoRepository({ client: fake.client, householdId: 'h1' }) }
}

describe('Supabase photo repository', () => {
  it('uploads into the household folder of the private bucket', async () => {
    const { fake, photos } = setup()
    const photo = new Blob(['jpg'], { type: 'image/jpeg' })
    await photos.save('t1/c1/left-a.jpg', photo)
    expect(fake.storage[0]).toEqual({
      schema: 'storage',
      table: ALIGNER_PHOTO_BUCKET,
      calls: [
        {
          method: 'upload',
          args: ['h1/t1/c1/left-a.jpg', photo, { contentType: 'image/jpeg' }],
        },
      ],
    })
  })

  it('asks for every address in one call and leaves out missing files', async () => {
    const { fake, photos } = setup({
      [`storage:${ALIGNER_PHOTO_BUCKET}.createSignedUrls`]: {
        data: [
          { path: 'h1/a.jpg', signedUrl: 'https://signed/a', error: null },
          { path: 'h1/gone.jpg', signedUrl: null, error: 'Object not found' },
        ],
      },
    })
    expect(await photos.urlsFor(['a.jpg', 'gone.jpg'])).toEqual({ 'a.jpg': 'https://signed/a' })
    expect(fake.storage[0]?.calls[0]?.args).toEqual([
      ['h1/a.jpg', 'h1/gone.jpg'],
      PHOTO_URL_SECONDS,
    ])
  })

  it('skips the call when there are no photos', async () => {
    const { fake, photos } = setup()
    expect(await photos.urlsFor([])).toEqual({})
    expect(fake.storage).toHaveLength(0)
  })

  it('throws when storage fails', async () => {
    const { photos } = setup({
      [`storage:${ALIGNER_PHOTO_BUCKET}.upload`]: { error: { message: 'too big' } },
      [`storage:${ALIGNER_PHOTO_BUCKET}.createSignedUrls`]: { error: { message: 'down' } },
    })
    await expect(photos.save('a.jpg', new Blob())).rejects.toThrow('upload photo failed: too big')
    await expect(photos.urlsFor(['a.jpg'])).rejects.toThrow('sign photo addresses failed: down')
  })
})

describe('Supabase photo repository read', () => {
  it('downloads the photo from the household folder', async () => {
    const { fake, photos } = setup({
      [`storage:${ALIGNER_PHOTO_BUCKET}.download`]: {
        data: new Blob(['hi'], { type: 'image/jpeg' }),
      },
    })
    expect(await photos.read('t1/c1/left.jpg')).toEqual({
      mimeType: 'image/jpeg',
      base64: 'aGk=',
    })
    expect(fake.storage[0]?.calls[0]).toEqual({
      method: 'download',
      args: ['h1/t1/c1/left.jpg'],
    })
  })

  it('gives null when the photo cannot be downloaded', async () => {
    const { photos } = setup({
      [`storage:${ALIGNER_PHOTO_BUCKET}.download`]: { error: { message: 'Object not found' } },
    })
    expect(await photos.read('gone.jpg')).toBeNull()
  })
})
