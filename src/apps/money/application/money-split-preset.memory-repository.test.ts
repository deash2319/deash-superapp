import { describe, expect, it } from 'vitest'
import { createMemorySplitPresetRepository } from './money-split-preset.memory-repository'

const stop = { id: 's1', personId: 'me', percent: 65 }

describe('createMemorySplitPresetRepository', () => {
  it('adds, replaces and hides deleted stops, and remembers there were some', async () => {
    const presets = createMemorySplitPresetRepository()
    expect(await presets.everMade()).toBe(false)
    await presets.save(stop)
    await presets.save({ ...stop, percent: 70 })
    expect(await presets.list()).toEqual([{ ...stop, percent: 70 }])
    await presets.softDelete('s1')
    expect(await presets.list()).toEqual([])
    expect(await presets.everMade()).toBe(true)
  })
})
