import { afterEach, describe, expect, it, vi } from 'vitest'
import type { GuestPage } from '../domain/wedding-guest-page.entity'
import { signPhoto, signStoryPhotos } from './wedding-guest-photos.server'

const signed = vi.hoisted(() => vi.fn())
vi.mock('server-only', () => ({}))
vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: () => ({
    storage: {
      from: (bucket: string) => ({
        createSignedUrl: (path: string, seconds: number) => signed(bucket, path, seconds),
      }),
    },
  }),
}))

const page = {
  story: [
    { title: 'First date', happenedOn: null, body: null, photoPath: 'h1/2019/first.jpg' },
    { title: 'No photo', happenedOn: null, body: null, photoPath: null },
  ],
} as unknown as GuestPage

afterEach(() => vi.unstubAllEnvs())

describe('story photos', () => {
  it('photo signer refuses a path not in the page’s story', async () => {
    await expect(signPhoto(page, 'h1/2019/someone-else.jpg')).rejects.toThrow(
      'not a photo on this page',
    )
    expect(signed).not.toHaveBeenCalled()
  })

  it('signs each story photo for an hour in the wedding-page bucket', async () => {
    vi.stubEnv('SUPABASE_SECRET_KEY', 'secret')
    signed.mockResolvedValue({ data: { signedUrl: 'https://signed/first.jpg' }, error: null })
    const result = await signStoryPhotos(page)
    expect(signed).toHaveBeenCalledWith('wedding-page', 'h1/2019/first.jpg', 3600)
    expect(result.story.map((moment) => moment.photoUrl)).toEqual([
      'https://signed/first.jpg',
      null,
    ])
  })

  it('leaves links out without the secret key', async () => {
    vi.stubEnv('SUPABASE_SECRET_KEY', '')
    expect(await signPhoto(page, 'h1/2019/first.jpg')).toBeNull()
  })
})
