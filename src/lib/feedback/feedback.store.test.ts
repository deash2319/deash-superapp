import { describe, expect, it } from 'vitest'
import { createFeedbackStore, FEEDBACK_STORAGE_KEY } from './feedback.store'

const memoryStorage = (initial: Record<string, string> = {}) => {
  const values = new Map(Object.entries(initial))
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, value),
  }
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 0))

describe('createFeedbackStore', () => {
  it('starts from the sample notes in a new browser', async () => {
    const store = createFeedbackStore({ storage: memoryStorage() })
    await settle()
    expect(store.getSnapshot()?.map((note) => note.id)).toEqual([
      'sample-1',
      'sample-2',
      'sample-3',
    ])
  })

  it('keeps a note written in one app for the next page to read', async () => {
    const storage = memoryStorage()
    const store = createFeedbackStore({ storage, newId: () => 'mine' })
    await store.restart('empty')
    await store.add({ appSlug: 'aligner', screen: '/aligner', kind: 'idea', body: 'Bigger ring' })

    const nextPage = createFeedbackStore({ storage })
    await settle()
    expect(nextPage.getSnapshot()).toMatchObject([{ id: 'mine', body: 'Bigger ring' }])
  })

  it('keeps a deleted note so Undo can bring it back', async () => {
    const storage = memoryStorage()
    const store = createFeedbackStore({ storage })
    await settle()
    await store.remove('sample-1')
    expect(store.getSnapshot()?.map((note) => note.id)).not.toContain('sample-1')
    expect(storage.getItem(FEEDBACK_STORAGE_KEY)).toContain('sample-1')

    await store.restore('sample-1')
    expect(store.getSnapshot()?.map((note) => note.id)).toContain('sample-1')
  })

  it('tells subscribers when the notes change', async () => {
    const store = createFeedbackStore({ storage: memoryStorage() })
    await settle()
    let calls = 0
    store.subscribe(() => (calls += 1))
    await store.setStatus('sample-1', 'done')
    expect(calls).toBe(1)
    expect(store.getSnapshot()?.find((note) => note.id === 'sample-1')?.status).toBe('done')
  })

  it('starts empty rather than failing on notes it cannot read', async () => {
    const store = createFeedbackStore({
      storage: memoryStorage({ [FEEDBACK_STORAGE_KEY]: '{not json' }),
    })
    await settle()
    expect(store.getSnapshot()).toEqual([])
  })
})
