import { describe, expect, it } from 'vitest'
import { createMemoryOutBreakRepository } from './aligner-out-break.memory-repository'

const outBreak = (id: string, treatmentId = 't1') => ({
  id,
  treatmentId,
  startedAt: new Date(2026, 11, 12, 9),
  endedAt: new Date(2026, 11, 12, 10),
})

describe('memory out-break repository', () => {
  it('lists only the breaks of the treatment asked for', async () => {
    const outBreaks = createMemoryOutBreakRepository([outBreak('b1'), outBreak('b2', 't2')])
    expect(await outBreaks.listForTreatment('t1')).toEqual([outBreak('b1')])
  })

  it('finds a break by id, or null when it is not there', async () => {
    const outBreaks = createMemoryOutBreakRepository([outBreak('b1')])
    expect(await outBreaks.findById('b1')).toEqual(outBreak('b1'))
    expect(await outBreaks.findById('missing')).toBeNull()
  })

  it('adds a new break and replaces one with the same id', async () => {
    const outBreaks = createMemoryOutBreakRepository([outBreak('b1')])
    const longer = { ...outBreak('b1'), endedAt: new Date(2026, 11, 12, 11) }
    await outBreaks.save(longer)
    await outBreaks.save(outBreak('b2'))
    expect(await outBreaks.listForTreatment('t1')).toEqual([longer, outBreak('b2')])
  })

  it('soft deletes: the break disappears from reads but is kept', async () => {
    const outBreaks = createMemoryOutBreakRepository([outBreak('b1')])
    await outBreaks.softDelete('b1')
    expect(await outBreaks.findById('b1')).toBeNull()
    expect(await outBreaks.listForTreatment('t1')).toEqual([])

    await outBreaks.save(outBreak('b1'))
    expect(await outBreaks.findById('b1')).toEqual(outBreak('b1'))
  })

  it('ignores a delete for a break that is not there', async () => {
    const outBreaks = createMemoryOutBreakRepository()
    await expect(outBreaks.softDelete('missing')).resolves.toBeUndefined()
  })
})
