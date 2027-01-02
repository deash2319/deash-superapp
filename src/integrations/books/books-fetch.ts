import 'server-only'
import { readSmallJson } from '@/lib/small-json'

/** Someone is waiting on the other end, so a slow answer is worth less than none. */
const TIMEOUT_MS = 6_000
/** A hundred editions of a classic come to a few hundred kilobytes. */
const MAX_JSON_BYTES = 2_000_000
const MAX_PICTURE_BYTES = 3_000_000
const MAX_REDIRECTS = 4

/** Open Library asks apps to say who they are, and gives those that do more room. */
const HEADERS = { 'user-agent': 'deash-superapp (https://github.com/deash2319/deash-superapp)' }

/** Reads JSON from a catalogue. Throws when it is down, too slow, or answers with something else. */
export const fetchCatalogue = async (url: string): Promise<unknown> => {
  const response = await fetch(url, {
    headers: HEADERS,
    cache: 'no-store',
    signal: AbortSignal.timeout(TIMEOUT_MS),
  })
  if (!response.ok) {
    await response.body?.cancel()
    throw new Error(`${new URL(url).host} answered ${response.status}`)
  }
  return readSmallJson(response, MAX_JSON_BYTES)
}

const HOSTS = ['covers.openlibrary.org', 'books.google.com']
/** Open Library keeps its pictures at the Internet Archive and sends requests on to it. */
const ONWARD = /(^|\.)archive\.org$/

/** Whether a picture may be fetched from here. Only the catalogues' own, never an address someone typed. */
export const isCoverAddress = (address: string) => {
  if (!URL.canParse(address)) return false
  const { protocol, hostname, port } = new URL(address)
  return protocol === 'https:' && port === '' && HOSTS.includes(hostname)
}

const isOnward = (url: URL) =>
  url.protocol === 'https:' &&
  url.port === '' &&
  (HOSTS.includes(url.hostname) || ONWARD.test(url.hostname))

export type Picture = { mimeType: string; base64: string }

const readPicture = async (response: Response): Promise<Picture> => {
  const mimeType = response.headers.get('content-type')?.split(';')[0] ?? ''
  if (!/^image\/(jpeg|png|webp|gif)$/.test(mimeType)) throw new Error('cover is not a picture')
  if (Number(response.headers.get('content-length') ?? 0) > MAX_PICTURE_BYTES) {
    throw new Error('cover is too big')
  }
  const bytes = Buffer.from(await response.arrayBuffer())
  if (bytes.length > MAX_PICTURE_BYTES) throw new Error('cover is too big')
  return { mimeType, base64: bytes.toString('base64') }
}

/**
 * Fetches a cover so the phone can read its colours: a browser may show another site's picture but
 * not look inside it. Follows redirects one at a time, and only within the catalogues' own hosts.
 */
export const fetchCoverPicture = async (address: string): Promise<Picture> => {
  if (!isCoverAddress(address)) throw new Error('not a catalogue cover')
  let url = new URL(address)
  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    const response = await fetch(url, {
      headers: HEADERS,
      cache: 'no-store',
      redirect: 'manual',
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
    if (response.ok) return readPicture(response)
    await response.body?.cancel()
    const next = response.headers.get('location')
    if (response.status < 300 || response.status >= 400 || !next) {
      throw new Error(`cover answered ${response.status}`)
    }
    url = new URL(next, url)
    if (!isOnward(url)) throw new Error('cover moved somewhere else')
  }
  throw new Error('cover moved too often')
}
