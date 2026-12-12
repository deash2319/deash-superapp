import 'server-only'
import { timingSafeEqual } from 'node:crypto'

/** Vercel sends `Authorization: Bearer <CRON_SECRET>` with scheduled requests. */
export const isCronRequest = (request: Request) => {
  const secret = process.env.CRON_SECRET
  if (!secret) return false
  const given = Buffer.from(request.headers.get('authorization') ?? '')
  const expected = Buffer.from(`Bearer ${secret}`)
  return given.length === expected.length && timingSafeEqual(given, expected)
}
