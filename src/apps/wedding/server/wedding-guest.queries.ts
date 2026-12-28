import 'server-only'
import { cookies } from 'next/headers'
import type { GuestPage } from '../domain/wedding-guest-page.entity'
import { openGuestPages } from './wedding-guest.container'
import { signStoryPhotos } from './wedding-guest-photos.server'

/** The guest page's session cookie (ADR-0018). */
export const GUEST_COOKIE = 'wedding_guest'

export const GUEST_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: true,
  sameSite: 'lax',
  path: '/rsvp',
  maxAge: 180 * 24 * 60 * 60,
} as const

/** The signed-in guest's token, or null before a code is entered. */
export const guestToken = async () => (await cookies()).get(GUEST_COOKIE)?.value ?? null

/** What the guest page shows the guest whose cookie this is, or null for the code box. */
export const loadGuestPage = async (): Promise<GuestPage | null> => {
  const token = await guestToken()
  if (!token) return null
  const page = await openGuestPages().page(token)
  return page ? signStoryPhotos(page) : null
}
