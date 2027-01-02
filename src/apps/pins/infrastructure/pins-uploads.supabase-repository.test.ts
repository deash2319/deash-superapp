import { expect, it } from 'vitest'
import { createSupabaseFake } from '../../../../test/supabase-fake'
import { createSupabaseUploads } from './pins-uploads.supabase-repository'

const build = (answers: Parameters<typeof createSupabaseFake>[0]) => {
  const fake = createSupabaseFake(answers)
  return {
    uploads: createSupabaseUploads({ client: fake.client, householdId: 'h1' }, 'pins-media'),
    storage: fake.storage,
  }
}

it('opens an address in the household’s own folder', async () => {
  const { uploads, storage } = build({
    'storage:pins-media.createSignedUploadUrl': { data: { signedUrl: 'https://up' } },
  })
  expect(await uploads.open('2027/a.jpg')).toEqual({ path: '2027/a.jpg', uploadUrl: 'https://up' })
  expect(JSON.stringify(storage)).toContain('h1/2027/a.jpg')
})

it('throws when it may not', async () => {
  const { uploads } = build({
    'storage:pins-media.createSignedUploadUrl': { error: { message: 'denied' } },
  })
  await expect(uploads.open('2027/a.jpg')).rejects.toThrow('denied')
})

it('knows whether a photo arrived', async () => {
  const there = build({ 'storage:pins-media.exists': { data: true } })
  expect(await there.uploads.has('2027/a.jpg')).toBe(true)
  const missing = build({ 'storage:pins-media.exists': { data: false } })
  expect(await missing.uploads.has('2027/a.jpg')).toBe(false)
})
