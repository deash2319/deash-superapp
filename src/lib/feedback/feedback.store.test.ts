import { describe, expect, it, vi } from 'vitest'
import { createMockFeedbackContainer } from './feedback.container'
import { createFeedbackStore, type FeedbackSource } from './feedback.store'

const now = new Date('2026-12-14T08:00:00.000Z')
const draft = { appSlug: 'aligner', screen: null, kind: 'idea', body: 'Bigger ring' } as const

const sampleStore = () => createFeedbackStore(createMockFeedbackContainer('sample', now))

const failing = (overrides: Partial<FeedbackSource> = {}): FeedbackSource => ({
  ...createMockFeedbackContainer('empty', now),
  ...overrides,
})

describe('createFeedbackStore', () => {
  it('is loading until the first read has finished', async () => {
    const store = sampleStore()
    expect(store.getSnapshot()).toEqual({ notes: null, hasFailed: false })
    await store.ready()
    expect(store.getSnapshot().notes?.map((note) => note.id)).toEqual([
      'sample-1',
      'sample-2',
      'sample-3',
      'sample-4',
    ])
  })

  it("holds one app's notes when given that app", async () => {
    const store = createFeedbackStore(createMockFeedbackContainer('sample', now), {
      scope: { appSlug: 'aligner' },
    })
    await store.ready()
    expect(store.getSnapshot().notes?.map((note) => note.appSlug)).toEqual(['aligner', 'aligner'])
  })

  it('reads the notes again after each change and tells subscribers', async () => {
    const store = sampleStore()
    await store.ready()
    let calls = 0
    store.subscribe(() => (calls += 1))
    await store.setStatus('sample-1', { status: 'done', remark: 'Remembered now' })
    expect(calls).toBe(1)
    expect(store.getSnapshot().notes?.find((note) => note.id === 'sample-1')).toMatchObject({
      status: 'done',
      closeRemark: 'Remembered now',
    })
  })

  it('edits a note and reads the notes again', async () => {
    const store = sampleStore()
    await store.ready()
    const result = await store.edit('sample-1', { kind: 'bug', body: 'Edited', remark: 'More' })
    expect(result.ok).toBe(true)
    expect(store.getSnapshot().notes?.find((note) => note.id === 'sample-1')).toMatchObject({
      kind: 'bug',
      body: 'Edited',
      closeRemark: 'More',
    })
  })

  it('hides a deleted note until Undo brings it back', async () => {
    const store = sampleStore()
    await store.ready()
    await store.remove('sample-1')
    expect(store.getSnapshot().notes?.map((note) => note.id)).not.toContain('sample-1')
    await store.restore('sample-1')
    expect(store.getSnapshot().notes?.map((note) => note.id)).toContain('sample-1')
  })

  it('passes on what a use case refused', async () => {
    const store = sampleStore()
    await store.ready()
    expect(await store.add({ ...draft, body: ' ' })).toEqual({ ok: false, error: 'invalid-input' })
  })

  it('says when a change cannot reach the database', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const store = createFeedbackStore(
      failing({ add: vi.fn().mockRejectedValue(new Error('offline')) }),
    )
    await store.ready()
    expect(await store.add(draft)).toEqual({ ok: false, error: 'unreachable' })
  })

  it('marks a failed first read, and clears it once a reload works', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const list = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValue([])
    const store = createFeedbackStore(failing({ list }))
    await store.ready()
    expect(store.getSnapshot()).toEqual({ notes: null, hasFailed: true })
    await store.reload()
    expect(store.getSnapshot()).toEqual({ notes: [], hasFailed: false })
  })

  it('keeps showing notes when a later read fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const list = vi.fn().mockResolvedValueOnce([]).mockRejectedValue(new Error('offline'))
    const store = createFeedbackStore(failing({ list }))
    await store.ready()
    await store.reload()
    expect(store.getSnapshot()).toEqual({ notes: [], hasFailed: true })
  })

  it('moves browser notes before the first read, and still reads if that fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const order: string[] = []
    const store = createFeedbackStore(failing({ list: async () => (order.push('list'), []) }), {
      beforeFirstLoad: async () => (order.push('move'), Promise.reject(new Error('offline'))),
    })
    await store.ready()
    expect(order).toEqual(['move', 'list'])
    expect(store.getSnapshot().notes).toEqual([])
  })
})
