'use server'

import { createHash } from 'node:crypto'
import { cookies, headers } from 'next/headers'
import { z } from 'zod'
import type { Result } from '@/lib/result'
import type { GuestPageError, SongRequest } from '../application/wedding-guest-page.repository'
import { isDateKey } from '../domain/wedding-day.entity'
import { WEDDING_EVENTS, type WeddingEvent } from '../domain/wedding.constants'
import { openGuestPages } from './wedding-guest.container'
import { GUEST_COOKIE, GUEST_COOKIE_OPTIONS, guestToken } from './wedding-guest.queries'

const idSchema = z.string().min(1).max(64)
const answerSchema = z.object({
  guestId: idSchema,
  event: z.enum(WEDDING_EVENTS),
  rsvp: z.enum(['yes', 'no', 'maybe']),
  checkBackOn: z.string().refine(isDateKey).nullable(),
})
const songSchema = z.object({
  url: z.string().max(500).nullable(),
  title: z.string().max(120).nullable(),
  artist: z.string().max(120).nullable(),
})

/** Who is trying codes, without keeping their address: their IP hashed with a server secret. */
const clientHash = async () => {
  const ip = (await headers()).get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown'
  return createHash('sha256')
    .update(`${ip}${process.env.WEDDING_GUEST_HASH_SECRET ?? ''}`)
    .digest('hex')
}

/** Runs a call with the guest's token, or says they need a code again. */
const withToken = async <T>(
  call: (token: string) => Promise<Result<T, GuestPageError>>,
): Promise<Result<T, GuestPageError>> => {
  const token = await guestToken()
  return token ? call(token) : { ok: false, error: 'signed-out' }
}

/** Checks a typed code and, when it's someone's, keeps their session in the cookie. */
export const enterCode = async (
  formData: FormData,
): Promise<Result<void, 'wrong-code' | 'rate-limited' | 'invalid-input'>> => {
  const code = String(formData.get('code') ?? '').slice(0, 60)
  if (!code.trim()) return { ok: false, error: 'wrong-code' }
  const opened = await openGuestPages().open(code, await clientHash())
  if (!opened.ok) return opened
  ;(await cookies()).set(GUEST_COOKIE, opened.value, GUEST_COOKIE_OPTIONS)
  return { ok: true, value: undefined }
}

/**
 * Yes, no or maybe to church or dinner for someone in the guest's group; a maybe can name a
 * month to check back (ADR-0020).
 */
export const answerRsvp = async (
  guestId: string,
  event: WeddingEvent,
  rsvp: 'yes' | 'no' | 'maybe',
  checkBackOn: string | null,
): Promise<Result<void, GuestPageError>> => {
  const input = answerSchema.safeParse({ guestId, event, rsvp, checkBackOn })
  if (!input.success) return { ok: false, error: 'invalid-input' }
  const { event: which, rsvp: answer } = input.data
  return withToken((token) =>
    openGuestPages().saveRsvp(token, input.data.guestId, which, answer, input.data.checkBackOn),
  )
}

export const requestSong = async (song: SongRequest): Promise<Result<string, GuestPageError>> => {
  const input = songSchema.safeParse(song)
  if (!input.success) return { ok: false, error: 'invalid-input' }
  return withToken((token) => openGuestPages().addSong(token, input.data))
}

export const withdrawSong = async (songId: string): Promise<Result<void, GuestPageError>> => {
  if (!idSchema.safeParse(songId).success) return { ok: false, error: 'invalid-input' }
  return withToken((token) => openGuestPages().removeSong(token, songId))
}

/** "Not you? Leave": ends the session and forgets the cookie. */
export const leave = async (): Promise<void> => {
  const token = await guestToken()
  if (token) await openGuestPages().close(token)
  ;(await cookies()).delete({ name: GUEST_COOKIE, path: '/rsvp' })
}
