import { describe, expect, it } from 'vitest'
import { createMemoryBadgeRepository } from './calendar-badge.memory-repository'
import { saveBadge } from './calendar-save-badge.use-case'

const badge = { id: 'b1', memberId: 'u1', name: 'deon', colour: '#5b5fef', position: 0 }

describe('saveBadge', () => {
  it('renames a badge and changes its colour', async () => {
    const badges = createMemoryBadgeRepository([badge])
    const result = await saveBadge({ badges })({
      id: 'b1',
      change: { name: ' D ', colour: '#000000' },
    })
    expect(result).toEqual({ ok: true, value: undefined })
    expect(await badges.listLive()).toEqual([{ ...badge, name: 'D', colour: '#000000' }])
  })

  it('refuses a bad colour and a missing badge', async () => {
    const save = saveBadge({ badges: createMemoryBadgeRepository([badge]) })
    expect(await save({ id: 'b1', change: { colour: 'red' } })).toEqual({
      ok: false,
      error: 'invalid-input',
    })
    expect(await save({ id: 'gone', change: { name: 'x' } })).toEqual({
      ok: false,
      error: 'not-found',
    })
  })
})
