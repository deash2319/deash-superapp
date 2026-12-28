import { describe, expect, it } from 'vitest'
import { argsOf, createSupabaseFake } from '../../../../test/supabase-fake'
import { createSupabaseBurnRepository } from './macros-burn.supabase-repository'

describe('createSupabaseBurnRepository', () => {
  it("reads the person's live burns from core since a time", async () => {
    const fake = createSupabaseFake({
      'core.activity_burns': {
        data: [{ id: 'w1', app_slug: 'fitness', burned_at: '2026-12-15T12:55:00Z', kcal: '320' }],
      },
    })
    const burns = createSupabaseBurnRepository({
      client: fake.client,
      householdId: 'h1',
      userId: 'p1',
    })
    expect(await burns.listForPerson('p1', new Date('2026-12-01T00:00:00Z'))).toEqual([
      { id: 'w1', appSlug: 'fitness', burnedAt: new Date('2026-12-15T12:55:00Z'), kcal: 320 },
    ])
    const [query] = fake.queries
    expect(query?.schema).toBe('core')
    expect(query?.calls).toContainEqual({ method: 'eq', args: ['person_id', 'p1'] })
    expect(query?.calls).toContainEqual({ method: 'eq', args: ['is_deleted', false] })
    expect(argsOf(query, 'gte')).toEqual(['burned_at', '2026-12-01T00:00:00.000Z'])
  })

  it('throws when the read fails', async () => {
    const fake = createSupabaseFake({ 'core.activity_burns': { error: { message: 'down' } } })
    const burns = createSupabaseBurnRepository({
      client: fake.client,
      householdId: 'h1',
      userId: 'p1',
    })
    await expect(burns.listForPerson('p1', new Date())).rejects.toThrow('down')
  })
})
