// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { z } from 'zod'
import type { ConnectorViewer } from '@/lib/connector/connector.types'
import { createMemoryPinsRepositories } from '../application/pins-repositories.memory-repository'
import type { PinsRepositories } from '../application/pins-repositories.repository'
import type { PlaceDraft } from '../domain/pins-place.entity'
import { buildPlace } from '../domain/pins.builders'
import { pinsTools } from './pins.tools'

const at = vi.hoisted(() => ({ rows: null as unknown, arrived: new Set<string>() }))
vi.mock('./pins.services', () => ({
  pinsServices: {
    findAddress: async () => ({
      ok: true,
      value: [{ address: 'x', postalCode: '338987', latitude: 1.306, longitude: 103.8661 }],
    }),
    toSgd: async () => null,
  },
}))
vi.mock('./pins.container', async (original) => {
  const real = await original<typeof import('./pins.container')>()
  return {
    ...real,
    createSupabasePinsRepositories: () => at.rows,
    createSupabasePinsContainer: (
      _: unknown,
      services: Parameters<typeof real.createPinsContainer>[1]['services'],
    ) => real.createPinsContainer(at.rows as PinsRepositories, { personId: 'me', services }),
  }
})
vi.mock('../infrastructure/pins-uploads.supabase-repository', () => ({
  createSupabaseUploads: () => ({
    open: async (path: string) => ({ path, uploadUrl: `https://up/${path}` }),
    has: async (path: string) => at.arrived.has(path),
  }),
}))

const DRAFT: PlaceDraft = {
  name: 'Aubette',
  section: 'eat',
  kind: 'cafe',
  summary: 'Countryside brunch.',
  country: 'SG',
  city: 'Singapore',
  area: null,
  address: '66 Kampong Bugis #01-01',
  postalCode: '338987',
  googlePlaceId: null,
  cuisines: ['Brunch'],
  price: { low: 20, high: 30, currency: 'SGD' },
  hours: null,
  vibes: [],
  warnings: [],
  keyPoints: [],
  unsure: ['price'],
  link: { url: 'https://www.instagram.com/reel/abc/', postedBy: 'x', postedOn: null },
}

type Saved = {
  outcome: string
  place: { id: string; area: string }
  uploads: { path: string; upload_url: string }[]
}
const run = async (name: string, input: Record<string, unknown>) => {
  const tool = pinsTools.find((other) => other.name === name)
  if (!tool) throw new Error(name)
  return tool.run(tool.input.parse(input), {} as ConnectorViewer)
}
const save = async () => {
  const saved = await run('save_place', DRAFT)
  if (!saved.ok) throw new Error(saved.message)
  return saved.value as Saved
}

beforeEach(() => {
  at.rows = createMemoryPinsRepositories()
  at.arrived.clear()
})

describe('pinsTools', () => {
  it('can all be described to Claude, with help on the fields', () => {
    for (const tool of pinsTools) {
      const schema = z.toJSONSchema(tool.input, { io: 'input' })
      expect(Object.keys(schema.properties ?? {}).length).toBeGreaterThan(0)
    }
    const schema = JSON.stringify(
      z.toJSONSchema(pinsTools.find(({ name }) => name === 'save_place')!.input, { io: 'input' }),
    )
    expect(schema).toContain('Singapore: always look it up')
  })

  it('saves a place with its area worked out, and offers five places for stills', async () => {
    const saved = await save()
    expect(saved).toMatchObject({ outcome: 'waiting', place: { area: 'Kallang' } })
    expect(saved.uploads).toHaveLength(5)
    expect(saved.uploads[0]?.upload_url).toMatch(/^https:\/\/up\//)
  })

  it('says so when it is saved already, and finds it by link or name', async () => {
    await save()
    expect((await save()).outcome).toBe('already-saved')
    for (const query of ['aubette', 'https://www.instagram.com/p/abc/']) {
      expect(await run('find_place', { query })).toMatchObject({
        value: { places: [{ name: 'Aubette', status: 'waiting' }] },
      })
    }
  })

  it('keeps a still that was sent, or given as text, and nothing else', async () => {
    const { place, uploads } = await save()
    const first = { place_id: place.id, position: 1, path: uploads[0]?.path, content: null }
    expect(await run('add_still', first)).toMatchObject({ ok: false })
    at.arrived.add(uploads[0]?.path ?? '')
    expect(await run('add_still', first)).toMatchObject({ ok: true })
    const content = `/9j/${'A'.repeat(396)}`
    const second = { place_id: place.id, position: 2, path: null, content }
    expect(await run('add_still', second)).toMatchObject({ ok: true })
    expect(await run('add_still', { ...first, content })).toMatchObject({ ok: false })
    expect(await run('add_still', { ...second, content: null })).toMatchObject({ ok: false })
  })

  it('corrects only what it is given, and cannot approve', async () => {
    const { place } = await save()
    const change = { place_id: place.id, price: { low: 10, high: 10, currency: 'SGD' }, unsure: [] }
    expect(await run('update_place', change)).toMatchObject({
      value: { place: { name: 'Aubette', price: '$10 a person', unsure: [], status: 'waiting' } },
    })
    await expect(run('update_place', { place_id: place.id, status: 'approved' })).rejects.toThrow()
    const nowhere = buildPlace().id
    expect(await run('update_place', { place_id: nowhere, name: 'X' })).toMatchObject({ ok: false })
  })
})
