import 'server-only'
import { createAdminClient } from '@/lib/supabase/admin'
import type { GuestPage } from '../domain/wedding-guest-page.entity'

export const PHOTO_BUCKET = 'wedding-page'
const LINK_SECONDS = 60 * 60

/**
 * A short-lived link to one story photo. The only use of the secret key on the guest page
 * (ADR-0018): it signs only paths the guest's own page already lists, and nothing else.
 */
export const signPhoto = async (page: GuestPage, path: string) => {
  if (!page.story.some((moment) => moment.photoPath === path)) {
    throw new Error('wedding guest page: not a photo on this page')
  }
  if (!process.env.SUPABASE_SECRET_KEY) return null
  const { data, error } = await createAdminClient()
    .storage.from(PHOTO_BUCKET)
    .createSignedUrl(path, LINK_SECONDS)
  return error ? null : data.signedUrl
}

/** The page with a signed link on each story photo (null where there is none). */
export const signStoryPhotos = async (page: GuestPage): Promise<GuestPage> => ({
  ...page,
  story: await Promise.all(
    page.story.map(async (moment) => ({
      ...moment,
      photoUrl: moment.photoPath ? await signPhoto(page, moment.photoPath) : null,
    })),
  ),
})
