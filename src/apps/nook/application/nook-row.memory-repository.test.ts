import { expect, it } from 'vitest'
import { createMemoryRowRepository } from './nook-row.memory-repository'

it('saves, replaces, soft deletes and brings back rows', async () => {
  const rows = createMemoryRowRepository([{ id: 'a', name: 'A' }])
  await rows.save({ id: 'b', name: 'B' })
  await rows.save({ id: 'a', name: 'A2' })
  expect(await rows.list()).toEqual([
    { id: 'a', name: 'A2' },
    { id: 'b', name: 'B' },
  ])
  await rows.softDelete('a')
  await rows.softDelete('missing')
  expect(await rows.findById('a')).toBeNull()
  expect(await rows.list()).toHaveLength(1)
  expect(await rows.restore('a')).toBe(true)
  expect(await rows.restore('a')).toBe(false)
  expect(await rows.findById('a')).toEqual({ id: 'a', name: 'A2' })
})
