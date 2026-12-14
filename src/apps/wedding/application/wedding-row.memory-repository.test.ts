import { expect, it } from 'vitest'
import { createMemoryRowRepository } from './wedding-row.memory-repository'

it('saves, replaces, finds and soft deletes rows', async () => {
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
  expect(await rows.findById('b')).toEqual({ id: 'b', name: 'B' })
  expect(await rows.list()).toHaveLength(1)
})
