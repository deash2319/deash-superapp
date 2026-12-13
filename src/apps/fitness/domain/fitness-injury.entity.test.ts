import { describe, expect, it } from 'vitest'
import {
  injuryDraftSchema,
  injuryLimitFor,
  isActiveInjury,
  type Injury,
} from './fitness-injury.entity'

const injury = (overrides: Partial<Injury>): Injury => ({
  id: 'i1',
  personId: 'p1',
  area: 'shoulder',
  side: 'left',
  level: 'careful',
  note: '',
  startedOn: '2026-11-01',
  healedOn: null,
  ...overrides,
})

const bench = { loadedAreas: ['shoulder', 'elbow', 'wrist'] as const }

describe('injuryLimitFor', () => {
  it('is null when no injury touches the lift', () => {
    expect(injuryLimitFor({ loadedAreas: ['knee'] }, [injury({})])).toBeNull()
  })

  it('says careful for a careful injury', () => {
    expect(injuryLimitFor({ loadedAreas: [...bench.loadedAreas] }, [injury({})])).toEqual({
      level: 'careful',
      areas: ['shoulder'],
    })
  })

  it('lets avoid win and names only the avoided areas', () => {
    const limit = injuryLimitFor({ loadedAreas: [...bench.loadedAreas] }, [
      injury({}),
      injury({ id: 'i2', area: 'wrist', level: 'avoid' }),
    ])
    expect(limit).toEqual({ level: 'avoid', areas: ['wrist'] })
  })

  it('ignores healed injuries', () => {
    const healed = injury({ level: 'avoid', healedOn: '2026-12-01' })
    expect(isActiveInjury(healed)).toBe(false)
    expect(injuryLimitFor({ loadedAreas: [...bench.loadedAreas] }, [healed])).toBeNull()
  })
})

describe('injuryDraftSchema', () => {
  const draft = {
    area: 'knee',
    side: 'right',
    level: 'avoid',
    note: ' ACL rehab ',
    startedOn: '2026-11-01',
    healedOn: null,
  }

  it('accepts an injury and trims the note', () => {
    expect(injuryDraftSchema.parse(draft).note).toBe('ACL rehab')
  })

  it('refuses healing before it started', () => {
    expect(injuryDraftSchema.safeParse({ ...draft, healedOn: '2026-10-01' }).success).toBe(false)
  })
})
