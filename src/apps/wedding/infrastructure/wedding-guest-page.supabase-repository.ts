import type { SupabaseClient } from '@supabase/supabase-js'
import type { Result } from '@/lib/result'
import type {
  GuestPageError,
  GuestPageRepository,
} from '../application/wedding-guest-page.repository'
import { guestPageSchema } from '../domain/wedding-guest-page.entity'

const KNOWN_ERRORS: readonly GuestPageError[] = [
  'rate-limited',
  'rsvp-closed',
  'not-in-group',
  'not-invited',
  'not-yours',
  'invalid-input',
  'signed-out',
]

type RpcError = { message: string; code?: string } | null

/** A function's own error key, or a throw for anything the page can't explain (ADR-0018). */
const failure = (error: NonNullable<RpcError>): { ok: false; error: GuestPageError } => {
  const key = KNOWN_ERRORS.find((each) => each === error.message)
  if (error.code === 'P0001' && key) return { ok: false, error: key }
  throw new Error(`wedding guest page error: ${error.message || error.code}`)
}

/**
 * The guest page on Supabase: each call is one `wedding_public` function, run with the publishable
 * key and no signed-in session, so it reaches only what those functions allow (ADR-0018).
 */
export const createSupabaseGuestPageRepository = (client: SupabaseClient): GuestPageRepository => {
  const call = async (name: string, args: Record<string, unknown>) => {
    const { data, error } = (await client.schema('wedding_public').rpc(name, args)) as {
      data: unknown
      error: RpcError
    }
    return { data, error }
  }
  const done = async (
    name: string,
    args: Record<string, unknown>,
  ): Promise<Result<void, GuestPageError>> => {
    const { error } = await call(name, args)
    return error ? failure(error) : { ok: true, value: undefined }
  }

  return {
    open: async (code, clientHash) => {
      const { data, error } = await call('open_session', {
        p_code: code,
        p_client_hash: clientHash,
      })
      if (error) {
        const failed = failure(error)
        return failed.error === 'rate-limited'
          ? { ok: false, error: 'rate-limited' }
          : { ok: false, error: 'invalid-input' }
      }
      return typeof data === 'string'
        ? { ok: true, value: data }
        : { ok: false, error: 'wrong-code' }
    },
    page: async (token) => {
      const { data, error } = await call('page', { p_token: token })
      if (error) throw new Error(`wedding guest page error: ${error.message}`)
      return data === null ? null : guestPageSchema.parse(data)
    },
    saveRsvp: (token, guestId, event, rsvp, checkBackOn) =>
      done('save_rsvp', {
        p_token: token,
        p_guest_id: guestId,
        p_event: event,
        p_rsvp: rsvp,
        p_check_back_on: checkBackOn,
      }),
    addSong: async (token, song) => {
      const { data, error } = await call('add_song', {
        p_token: token,
        p_url: song.url,
        p_title: song.title,
        p_artist: song.artist,
      })
      return error ? failure(error) : { ok: true, value: String(data) }
    },
    removeSong: (token, songId) => done('remove_song', { p_token: token, p_song_id: songId }),
    close: async (token) => {
      await done('close_session', { p_token: token })
    },
  }
}
