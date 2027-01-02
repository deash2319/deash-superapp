// @vitest-environment node
import { beforeEach, expect, it, vi } from 'vitest'
import { getHubContext } from '@/lib/hub-context/hub-context.queries'
import { createNookAssistantSource } from './nook.assistant'
import { createMockNookContainer, MOCK_OTHER_ID } from './nook.container'
import { openNook } from './nook.queries'

vi.mock('@/lib/hub-context/hub-context.queries', () => ({ getHubContext: vi.fn() }))
vi.mock('./nook.queries', () => ({ openNook: vi.fn() }))

const now = new Date('2027-06-15T04:00:00Z')
const context = { now, timeZone: 'Asia/Singapore' } as never
const source = createNookAssistantSource({ slug: 'nook', name: 'Nook' })
const run = (id: string) => source.reads.find((read) => read.id === id)?.run(context)

beforeEach(() => {
  vi.mocked(openNook).mockResolvedValue({ ok: true, value: createMockNookContainer('sample', now) })
  vi.mocked(getHubContext).mockResolvedValue({
    members: [{ id: MOCK_OTHER_ID, name: 'Ash' }],
  } as never)
})

it('reads both libraries, each labelled, without ids or covers', async () => {
  const answer = await run('nook.library')
  expect(answer).toMatchObject({
    asker: {
      shelves: {
        'Reading now': [{ title: 'The Salt Orchard', at: 'Chapter 8, page 142', format: 'Kobo' }],
        Finished: [
          { title: 'The Understudy', stars: 3.5 },
          { title: 'Tidewater', stars: 4 },
        ],
      },
      thisYear: { finished: 2, goal: 15, pages: 646, averageStars: 3.8 },
      daysReadInARow: 6,
    },
    otherPerson: {
      name: 'Ash',
      theirs: { shelves: { 'Reading now': [{ title: 'Small Hours' }] } },
    },
  })
  expect(JSON.stringify(answer)).not.toMatch(/0000-4000|data:image/)
})

it('reads notes and quotes with their place', async () => {
  expect(await run('nook.notes')).toMatchObject({
    asker: [{ book: 'Tidewater', where: 'Page 201' }, { where: 'Chapter 8, page 140' }, {}, {}],
    otherPerson: { name: 'Ash', theirs: [{ book: 'Small Hours', thought: 'Yes.' }] },
  })
})

it('has no one else’s side without a partner, and fails when it cannot read', async () => {
  vi.mocked(getHubContext).mockResolvedValue(null)
  expect(await run('nook.library')).toMatchObject({ otherPerson: null })
  vi.mocked(openNook).mockResolvedValue({ ok: false, error: 'signed-out' })
  await expect(run('nook.notes')).rejects.toThrow('signed-out')
})
