import { readLink } from '../domain/pins-link.entity'
import type { Place } from '../domain/pins-place.entity'
import { plainName } from '../domain/pins-same-place.entity'
import type { PinsRepositories } from './pins-repositories.repository'

const MOST = 20

/**
 * Places that go by a name, or that came from a post. Every status is included, so Claude can say
 * that one was turned down before.
 */
export const findPlaces =
  ({ places, links }: Pick<PinsRepositories, 'places' | 'links'>) =>
  async (words: string): Promise<Place[]> => {
    const all = await places.list()
    const post = readLink(words.trim())
    if (post) {
      const from = new Set(
        (await links.list())
          .filter((l) => l.platform === post.platform && l.externalId === post.externalId)
          .map((link) => link.placeId),
      )
      return all.filter((place) => from.has(place.id))
    }
    const wanted = plainName(words)
    if (!wanted) return []
    return all.filter((place) => plainName(place.name).includes(wanted)).slice(0, MOST)
  }
