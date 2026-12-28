import { describe, expect, it } from 'vitest'
import type { PhotoComparison } from '../domain/aligner-photo-comparison.entity'
import { createMemoryPhotoComparisonRepository } from './aligner-photo-comparison.memory-repository'

const comparison: PhotoComparison = {
  id: 'p1',
  treatmentId: 't1',
  earlierCheckinId: 'c1',
  laterCheckinId: 'c2',
  reading: {
    summary: 'Straighter.',
    overall: 'more-aligned',
    alignment: [],
    angles: [],
    photoNotes: [],
  },
  createdAt: new Date('2026-12-14T10:00:00Z'),
}

describe('memory photo comparison repository', () => {
  it('finds a comparison whichever order the pair is given in', async () => {
    const comparisons = createMemoryPhotoComparisonRepository([comparison])
    expect(await comparisons.findForPair('c1', 'c2')).toEqual(comparison)
    expect(await comparisons.findForPair('c2', 'c1')).toEqual(comparison)
    expect(await comparisons.findForPair('c1', 'c3')).toBeNull()
  })

  it('saves a comparison and hides a deleted one', async () => {
    const comparisons = createMemoryPhotoComparisonRepository()
    await comparisons.save(comparison)
    expect(await comparisons.findForPair('c1', 'c2')).toEqual(comparison)
    await comparisons.softDelete('p1')
    expect(await comparisons.findForPair('c1', 'c2')).toBeNull()
  })

  it('ignores deleting a comparison that is not there', async () => {
    const comparisons = createMemoryPhotoComparisonRepository()
    await expect(comparisons.softDelete('missing')).resolves.toBeUndefined()
  })
})
