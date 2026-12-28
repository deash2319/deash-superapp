import { describe, expect, it } from 'vitest'
import { createMemoryOutBreakRepository } from './aligner-out-break.memory-repository'
import { deleteOutBreak } from './aligner-delete-out-break.use-case'

const outBreak = { id: 'b1', treatmentId: 't1', startedAt: new Date(), endedAt: new Date() }

describe('deleteOutBreak', () => {
  it('hides the break from later reads', async () => {
    const outBreaks = createMemoryOutBreakRepository([outBreak])
    expect(await deleteOutBreak({ outBreaks })('b1')).toEqual({ ok: true, value: undefined })
    expect(await outBreaks.findById('b1')).toBeNull()
  })

  it('refuses a break that is not there', async () => {
    const outBreaks = createMemoryOutBreakRepository([outBreak])
    await deleteOutBreak({ outBreaks })('b1')
    expect(await deleteOutBreak({ outBreaks })('b1')).toEqual({ ok: false, error: 'not-found' })
  })
})
