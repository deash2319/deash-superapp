import type { SupabaseClient } from '@supabase/supabase-js'
import { expect, it, vi } from 'vitest'
import {
  createSupabaseFeedbackPhotoRepository,
  FEEDBACK_PHOTO_BUCKET,
} from './feedback-photo.supabase-repository'

it("keeps screenshots in the feedback bucket, inside the household's folder", async () => {
  const upload = vi.fn(async () => ({ error: null }))
  const from = vi.fn(() => ({ upload }))
  const client = { storage: { from } } as unknown as SupabaseClient
  await createSupabaseFeedbackPhotoRepository({ client, householdId: 'h1' }).save('n1.jpg', {
    mimeType: 'image/jpeg',
    base64: 'aGk=',
  })
  expect(from).toHaveBeenCalledWith(FEEDBACK_PHOTO_BUCKET)
  expect(upload).toHaveBeenCalledWith('h1/n1.jpg', expect.any(Uint8Array), {
    contentType: 'image/jpeg',
  })
})
