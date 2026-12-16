import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it, vi } from 'vitest'
import { createSupabasePhotoBucket, PHOTO_URL_SECONDS } from './photo-bucket.supabase-repository'

const fakeStorage = (replies: { upload?: unknown; sign?: unknown } = {}) => {
  const upload = vi.fn(async () => replies.upload ?? { error: null })
  const createSignedUrls = vi.fn(async () => replies.sign ?? { data: [], error: null })
  const from = vi.fn(() => ({ upload, createSignedUrls }))
  const client = { storage: { from } } as unknown as SupabaseClient
  return { client, from, upload, createSignedUrls }
}

const build = (fake: ReturnType<typeof fakeStorage>) =>
  createSupabasePhotoBucket({
    client: fake.client,
    bucket: 'macros-photos',
    householdId: 'h1',
    owner: 'macros',
  })

describe('createSupabasePhotoBucket', () => {
  it("uploads a photo as bytes into the household's folder", async () => {
    const fake = fakeStorage()
    await build(fake).save('2026/e1.jpg', { mimeType: 'image/jpeg', base64: btoa('hi') })
    expect(fake.from).toHaveBeenCalledWith('macros-photos')
    expect(fake.upload).toHaveBeenCalledWith('h1/2026/e1.jpg', new Uint8Array([104, 105]), {
      contentType: 'image/jpeg',
    })
  })

  it('throws when the upload fails, naming the app', async () => {
    const fake = fakeStorage({ upload: { error: { message: 'denied' } } })
    await expect(
      build(fake).save('e1.jpg', { mimeType: 'image/jpeg', base64: 'aGk=' }),
    ).rejects.toThrow('macros: upload photo failed: denied')
  })

  it('signs each path once and returns addresses keyed by path', async () => {
    const fake = fakeStorage({
      sign: {
        data: [
          { path: 'h1/a.jpg', signedUrl: 'https://signed/a' },
          { path: 'h1/b.jpg', signedUrl: null },
        ],
        error: null,
      },
    })
    expect(await build(fake).urlsFor(['a.jpg', 'b.jpg', 'a.jpg'])).toEqual({
      'a.jpg': 'https://signed/a',
    })
    expect(fake.createSignedUrls).toHaveBeenCalledWith(['h1/a.jpg', 'h1/b.jpg'], PHOTO_URL_SECONDS)
  })

  it('asks for nothing without paths, and shows no pictures when signing fails', async () => {
    const fake = fakeStorage({ sign: { data: null, error: { message: 'down' } } })
    expect(await build(fake).urlsFor([])).toEqual({})
    expect(fake.createSignedUrls).not.toHaveBeenCalled()
    vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(await build(fake).urlsFor(['a.jpg'])).toEqual({})
  })
})
