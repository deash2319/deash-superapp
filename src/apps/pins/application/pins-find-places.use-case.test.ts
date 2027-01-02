import { expect, it } from 'vitest'
import { buildPlace } from '../domain/pins.builders'
import { findPlaces } from './pins-find-places.use-case'
import { createMemoryPinsRepositories } from './pins-repositories.memory-repository'

const find = findPlaces(
  createMemoryPinsRepositories({
    places: [
      buildPlace({ id: 'a', name: 'Café Ceres' }),
      buildPlace({ id: 'b', name: 'Aubette', status: 'rejected' }),
    ],
    links: [
      {
        id: 'l',
        placeId: 'b',
        url: 'https://www.instagram.com/reel/abc/',
        platform: 'instagram',
        externalId: 'abc',
        postedBy: null,
        postedOn: null,
      },
    ],
  }),
)
const ids = async (words: string) => (await find(words)).map(({ id }) => id)

it('finds by part of a name or by the post, whatever became of the place', async () => {
  expect(await ids('cafe ceres')).toEqual(['a'])
  expect(await ids('CERES')).toEqual(['a'])
  expect(await ids('https://www.instagram.com/p/abc/?igsh=1')).toEqual(['b'])
  expect(await ids('https://www.instagram.com/p/other/')).toEqual([])
  expect(await ids(' ')).toEqual([])
})
