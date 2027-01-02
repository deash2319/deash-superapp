import { expect, it } from 'vitest'
import { buildPlace } from '../domain/pins.builders'
import { decidePlaces } from './pins-decide-places.use-case'
import { createMemoryPlaceRepository } from './pins-row.memory-repository'

const ID = ['00000000-0000-4000-8000-00000000000a', '00000000-0000-4000-8000-00000000000b'] as const
const build = () => {
  const places = createMemoryPlaceRepository(
    ID.map((id) => buildPlace({ id, status: 'waiting', version: 'v' })),
  )
  const now = () => new Date('2027-01-02T10:00:00Z')
  return { places, decide: decidePlaces({ places, now, personId: 'me' }) }
}

it('approves many, and takes one back', async () => {
  const { decide } = build()
  const all = await decide({ status: 'approved', places: ID.map((id) => ({ id, version: 'v' })) })
  if (!all.ok) throw new Error(all.error)
  expect(all.value.missedIds).toEqual([])
  expect(all.value.places).toMatchObject([
    { status: 'approved', decidedBy: 'me', decidedAt: '2027-01-02T10:00:00.000Z' },
    { status: 'approved' },
  ])
  const version = all.value.places[0]?.version ?? ''
  expect(await decide({ status: 'waiting', places: [{ id: ID[0], version }] })).toMatchObject({
    value: { places: [{ status: 'waiting', decidedBy: null, decidedAt: null }] },
  })
})

it('leaves a place the other person changed first, and says which', async () => {
  const { decide, places } = build()
  await places.save(buildPlace({ id: ID[1], name: 'Changed', status: 'waiting' }))
  const decided = await decide({
    status: 'approved',
    places: ID.map((id) => ({ id, version: 'v' })),
  })
  expect(decided).toMatchObject({ value: { places: [{ id: ID[0] }], missedIds: [ID[1]] } })
  expect((await places.findById(ID[1]))?.status).toBe('waiting')
})

it('refuses an empty list', async () => {
  expect(await build().decide({ status: 'approved', places: [] })).toEqual({
    ok: false,
    error: 'invalid-input',
  })
})
