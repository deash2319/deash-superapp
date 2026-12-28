type Fetch = typeof fetch

const RETRY_AFTER_MS = 1000

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

/** The database's answer when a sign-in was renewed a moment ago by a clock running ahead. */
const isTokenTooNew = async (response: Response) => {
  if (response.status !== 401) return false
  try {
    const body: unknown = await response.clone().json()
    return (
      typeof body === 'object' &&
      body !== null &&
      'message' in body &&
      body.message === 'JWT issued at future'
    )
  } catch {
    return false
  }
}

/**
 * Wraps fetch for the Supabase client. Right after a sign-in is renewed, the database can
 * refuse it for a second or two as "JWT issued at future", because Supabase Auth's clock runs
 * slightly ahead of the database's. Seen in production on 15 and 16 Dec 2026, each time about
 * two seconds after a renewal, and a second later the same request went through. So on that
 * one refusal, wait a second and send the request once more; every other answer is untouched.
 *
 * The secret key the scheduled jobs use meets the same refusal: on 28 Dec 2026 it stopped
 * Calendar's half-hourly summary job twice in a row.
 */
export const freshTokenFetch =
  (
    fetcher: Fetch = (input, init) => fetch(input, init),
    wait: (ms: number) => Promise<void> = sleep,
  ): Fetch =>
  async (input, init) => {
    const response = await fetcher(input, init)
    if (!(await isTokenTooNew(response))) return response
    await wait(RETRY_AFTER_MS)
    return fetcher(input, init)
  }
