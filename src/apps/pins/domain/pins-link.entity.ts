import type { Platform } from './pins.constants'

/** A post a place came from. One reel can give several places, and a place can have several. */
export type Link = {
  id: string
  placeId: string
  url: string
  platform: Platform
  externalId: string
  postedBy: string | null
  postedOn: string | null
}

type Rule = { platform: Platform; host: RegExp; id: (url: URL) => string | null }

const pathId = (pattern: RegExp) => (url: URL) => pattern.exec(url.pathname)?.[1] ?? null

const RULES: readonly Rule[] = [
  {
    platform: 'instagram',
    host: /(^|\.)instagram\.com$/,
    id: pathId(/\/(?:p|reel|reels|tv)\/([\w-]+)/),
  },
  { platform: 'tiktok', host: /(^|\.)tiktok\.com$/, id: pathId(/\/(?:video|photo)\/(\d+)/) },
  {
    platform: 'youtube',
    host: /(^|\.)(youtube\.com|youtu\.be)$/,
    id: (url) =>
      url.hostname.endsWith('youtu.be')
        ? pathId(/^\/([\w-]+)/)(url)
        : (url.searchParams.get('v') ?? pathId(/\/(?:shorts|live)\/([\w-]+)/)(url)),
  },
]

/**
 * Which post an address is of, whatever was added to it by the share button. Null when it is not
 * an https address. A post with no id of its own goes by its address, without what follows `?`.
 */
export const readLink = (
  address: string,
): { url: string; platform: Platform; externalId: string } | null => {
  if (!URL.canParse(address)) return null
  const url = new URL(address)
  if (url.protocol !== 'https:') return null
  const bare = `https://${url.hostname}${url.pathname}`
  const rule = RULES.find(({ host }) => host.test(url.hostname))
  const id = rule?.id(url)
  if (!rule) return { url: url.href, platform: 'other', externalId: url.href }
  // YouTube keeps the video's id after the `?`, so its address is kept whole.
  const kept = rule.platform === 'youtube' ? url.href : bare
  return { url: kept, platform: rule.platform, externalId: id ?? kept }
}
