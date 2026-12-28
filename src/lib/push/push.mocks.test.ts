import { describe, expect, it } from 'vitest'
import { createPushRowMock } from './push.mocks'

describe('createPushRowMock', () => {
  it('is a live, https phone for Aligner Tracker', () => {
    const row = createPushRowMock()
    expect(row).toMatchObject({ appSlug: 'aligner', isDeleted: false })
    expect(row.endpoint).toMatch(/^https:\/\//)
  })

  it('takes overrides', () => {
    expect(createPushRowMock({ ownerId: 'u2' }).ownerId).toBe('u2')
  })
})
