import { describe, expect, it } from 'vitest'
import {
  estimateOneRepMax,
  latestMaxes,
  repMaxDraftSchema,
  type RepMax,
} from './fitness-rep-max.entity'

const max = (overrides: Partial<RepMax>): RepMax => ({
  id: 'm1',
  personId: 'p1',
  exerciseId: 'bench',
  reps: 3,
  weightKg: 100,
  testedOn: '2026-12-01',
  ...overrides,
})

describe('estimateOneRepMax', () => {
  it('adds a tenth for a 3-rep max', () => {
    expect(estimateOneRepMax({ reps: 3, weightKg: 100 })).toBeCloseTo(110)
  })

  it('keeps a true single as it is', () => {
    expect(estimateOneRepMax({ reps: 1, weightKg: 120 })).toBe(120)
  })
})

describe('latestMaxes', () => {
  it('keeps the newest test per exercise', () => {
    const maxes = latestMaxes([
      max({ id: 'old', testedOn: '2026-10-01', weightKg: 90 }),
      max({ id: 'new', testedOn: '2026-12-01' }),
      max({ id: 'squat', exerciseId: 'squat', weightKg: 140 }),
    ])
    expect(maxes.get('bench')?.id).toBe('new')
    expect(maxes.get('squat')?.weightKg).toBe(140)
  })
})

describe('repMaxDraftSchema', () => {
  it('accepts a dated 3-rep max', () => {
    const draft = { exerciseId: 'bench', reps: 3, weightKg: 70, testedOn: '2026-12-12' }
    expect(repMaxDraftSchema.parse(draft)).toEqual(draft)
  })

  it('refuses high reps, no weight and bad dates', () => {
    const base = { exerciseId: 'bench', reps: 3, weightKg: 70, testedOn: '2026-12-12' }
    expect(repMaxDraftSchema.safeParse({ ...base, reps: 15 }).success).toBe(false)
    expect(repMaxDraftSchema.safeParse({ ...base, weightKg: 0 }).success).toBe(false)
    expect(repMaxDraftSchema.safeParse({ ...base, testedOn: '12/12/2026' }).success).toBe(false)
  })
})
