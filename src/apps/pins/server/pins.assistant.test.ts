// @vitest-environment node
import { expect, it, vi } from 'vitest'
import { createPinsAssistantSource, summarisePlaces } from './pins.assistant'
import { createMockPinsContainer } from './pins.container'
import { openPins } from './pins.queries'

vi.mock('./pins.queries', () => ({ openPins: vi.fn() }))
const app = createMockPinsContainer('sample', new Date('2027-06-15T04:00:00Z'))
const context = { now: new Date(), timeZone: 'Asia/Singapore' }

it('gives approved places as plain facts, without ids or links', async () => {
  const places = summarisePlaces(await app.getOverview())
  expect(places).toHaveLength(7)
  expect(places.find(({ name }) => name === 'Kettle & Pine')).toMatchObject({
    where: 'Tanjong Pagar & Telok Ayer, Singapore, Singapore',
    price: '$70–110 a person',
    hours: ['Mon Closed', 'Tue–Sun 6pm–midnight'],
  })
  expect(JSON.stringify(places)).not.toMatch(/0000-4000|instagram|Halcyon/)
})

it('reads as the person asking', async () => {
  const [read] = createPinsAssistantSource({ slug: 'pins', name: 'Places' }).reads
  vi.mocked(openPins).mockResolvedValue({ ok: true, value: app })
  expect(await read?.run(context)).toHaveLength(7)
  vi.mocked(openPins).mockResolvedValue({ ok: false, error: 'signed-out' })
  await expect(read?.run(context)).rejects.toThrow('signed-out')
})
