import { describe, expect, it } from 'vitest'
import { createSupabaseFake } from '../../../test/supabase-fake'
import { createMemoryFeedbackNoteRepository } from './feedback-note.memory-repository'
import { createMemoryPhotoBucket } from '@/lib/photo/photo-bucket.memory-repository'
import {
  createFeedbackContainer,
  createMockFeedbackContainer,
  createSupabaseFeedbackContainer,
} from './feedback.container'

const now = new Date('2026-12-14T08:00:00.000Z')
const draft = { appSlug: 'aligner', screen: null, kind: 'idea', body: 'Bigger ring' } as const

describe('createFeedbackContainer', () => {
  it('runs every use case on the same notes', async () => {
    const notes = createMemoryFeedbackNoteRepository()
    const app = createFeedbackContainer(notes, createMemoryPhotoBucket(), {
      newId: () => 'n1',
      now: () => now,
    })
    await app.add(draft)
    expect(await app.setStatus('n1', { status: 'done', remark: 'Ring is bigger' })).toMatchObject({
      ok: true,
    })
    expect(await app.remove('n1')).toEqual({ ok: true, value: undefined })
    expect(await app.list()).toEqual([])
    expect(await app.restore('n1')).toEqual({ ok: true, value: undefined })
    expect(await notes.list()).toMatchObject([
      { id: 'n1', status: 'done', closeRemark: 'Ring is bigger' },
    ])
    const moved = { ...(await app.list())[0]!, id: 'n2' }
    expect(await app.importNotes([moved])).toEqual({ ok: true, value: 1 })
  })
})

describe('createMockFeedbackContainer', () => {
  it('starts from the sample notes, or nothing', async () => {
    expect(await createMockFeedbackContainer('sample', now).list()).toHaveLength(4)
    expect(
      await createMockFeedbackContainer('sample', now).list({ appSlug: 'aligner' }),
    ).toHaveLength(2)
    expect(await createMockFeedbackContainer('empty', now).list()).toEqual([])
  })
})

describe('createSupabaseFeedbackContainer', () => {
  it('reads core.feedback for the household', async () => {
    const fake = createSupabaseFake({
      'core.feedback': { data: [] },
      'core.profiles': { data: [] },
    })
    const app = createSupabaseFeedbackContainer({
      client: fake.client,
      householdId: 'h1',
      userId: 'u1',
    })
    expect(await app.list()).toEqual([])
    expect(fake.queries.map((query) => `${query.schema}.${query.table}`)).toContain('core.feedback')
  })
})
