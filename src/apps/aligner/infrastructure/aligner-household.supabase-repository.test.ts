import { describe, expect, it } from 'vitest'
import { alignerDbError } from './aligner-household.supabase-repository'

describe('alignerDbError', () => {
  it('falls back to the error code', () => {
    expect(alignerDbError('x', { code: '42501' }).message).toBe('aligner: x failed: 42501')
  })
})
