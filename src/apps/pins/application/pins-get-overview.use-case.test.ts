import { expect, it, vi } from 'vitest'
import { buildPlace } from '../domain/pins.builders'
import { getOverview } from './pins-get-overview.use-case'
import { createMemoryPinsRepositories } from './pins-repositories.memory-repository'

it('reads everything, signing only the photos the first screens show', async () => {
  const rows = createMemoryPinsRepositories()
  await rows.places.save(buildPlace({ id: 'done', coverStillId: 'b' }))
  await rows.places.save(buildPlace({ id: 'new', status: 'waiting' }))
  const still = (id: string, placeId: string, position: number) =>
    rows.stills.save({ id, placeId, position, path: `2027/${id}.jpg` })
  await still('a', 'done', 1)
  await still('b', 'done', 2)
  await still('c', 'new', 1)
  await still('d', 'new', 2)
  const urlsFor = vi.fn(async (paths: readonly string[]) =>
    Object.fromEntries(paths.map((path) => [path, `https://x/${path}`])),
  )
  const read = getOverview({
    ...rows,
    media: { ...rows.media, urlsFor },
    newId: () => 's',
    personId: 'me',
  })
  const overview = await read()
  expect(urlsFor).toHaveBeenCalledExactlyOnceWith(['2027/b.jpg', '2027/c.jpg', '2027/d.jpg'])
  expect(overview.stills.map(({ src }) => src)).toEqual([
    null,
    'https://x/2027/b.jpg',
    'https://x/2027/c.jpg',
    'https://x/2027/d.jpg',
  ])
  expect(overview).toMatchObject({ personId: 'me', settings: { country: 'SG' }, visits: [] })
})

it('asks for no addresses when there are no photos', async () => {
  const rows = createMemoryPinsRepositories()
  const urlsFor = vi.fn(async () => ({}))
  const media = { ...rows.media, urlsFor }
  await getOverview({ ...rows, media, newId: () => 's', personId: 'me' })()
  expect(urlsFor).not.toHaveBeenCalled()
})
