import { describe, expect, it } from 'vitest'
import { createMemoryRows } from './fitness-rows.memory-repository'

describe('createMemoryRows', () => {
  it('hides a removed row but keeps it until saved again', async () => {
    const rows = createMemoryRows([{ id: 'a', n: 1 }])
    await rows.remove('a')
    expect(await rows.list()).toEqual([])
    expect(await rows.findById('a')).toBeNull()
    await rows.save({ id: 'a', n: 2 })
    expect(await rows.list()).toEqual([{ id: 'a', n: 2 }])
  })

  it('finds and brings back a removed row', async () => {
    const rows = createMemoryRows([{ id: 'a', n: 1 }])
    expect(await rows.findDeleted('a')).toBeNull()
    await rows.remove('a')
    expect(await rows.findDeleted('a')).toEqual({ id: 'a', n: 1 })
    await rows.restore('a')
    expect(await rows.findById('a')).toEqual({ id: 'a', n: 1 })
  })
})
