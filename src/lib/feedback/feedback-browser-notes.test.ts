import { describe, expect, it, vi } from 'vitest'
import { FEEDBACK_STORAGE_KEY, moveBrowserNotes, readBrowserNotes } from './feedback-browser-notes'

const ID = '7f9c1c3e-5f43-4f0b-9a7e-2a0d4b1c6e11'

const saved = (id: string, isDeleted = false) => ({
  note: {
    id,
    appSlug: 'aligner',
    screen: null,
    kind: 'idea',
    body: `Note ${id}`,
    status: 'open',
    createdAt: '2026-12-12T10:00:00.000Z',
    doneAt: null,
    closeRemark: null,
    closedByName: null,
  },
  isDeleted,
})

const storageWith = (value?: string) => {
  const values = new Map<string, string>(value === undefined ? [] : [[FEEDBACK_STORAGE_KEY, value]])
  return {
    getItem: (key: string) => values.get(key) ?? null,
    removeItem: (key: string) => void values.delete(key),
    has: () => values.has(FEEDBACK_STORAGE_KEY),
  }
}

describe('readBrowserNotes', () => {
  it('finds nothing in a browser that kept no notes', () => {
    expect(readBrowserNotes(storageWith())).toBeNull()
    expect(readBrowserNotes(storageWith('{not json'))).toBeNull()
    expect(readBrowserNotes(storageWith('{}'))).toBeNull()
  })

  it('keeps written notes and leaves deleted, sample and unreadable ones behind', () => {
    const rows = [saved(ID), saved('sample-1'), saved(crypto.randomUUID(), true), { bad: 1 }]
    const notes = readBrowserNotes(storageWith(JSON.stringify(rows)))
    expect(notes).toEqual([
      expect.objectContaining({ id: ID, createdAt: new Date('2026-12-12T10:00:00.000Z') }),
    ])
    expect(notes?.[0]?.authorName).toBeNull()
  })
})

describe('moveBrowserNotes', () => {
  it('moves the notes, then forgets them in the browser', async () => {
    const storage = storageWith(JSON.stringify([saved(ID)]))
    const importNotes = vi.fn().mockResolvedValue({ ok: true, value: 1 })
    expect(await moveBrowserNotes(storage, importNotes)).toBe(1)
    expect(importNotes).toHaveBeenCalledWith([expect.objectContaining({ id: ID })])
    expect(storage.has()).toBe(false)
  })

  it('keeps the notes for next time when the move fails', async () => {
    const storage = storageWith(JSON.stringify([saved(ID)]))
    const refused = vi.fn().mockResolvedValue({ ok: false, error: 'invalid-input' })
    expect(await moveBrowserNotes(storage, refused)).toBe(0)
    expect(storage.has()).toBe(true)

    const offline = vi.fn().mockRejectedValue(new Error('offline'))
    await expect(moveBrowserNotes(storage, offline)).rejects.toThrow('offline')
    expect(storage.has()).toBe(true)
  })

  it('forgets sample notes without sending anything', async () => {
    const storage = storageWith(JSON.stringify([saved('sample-1')]))
    const importNotes = vi.fn()
    expect(await moveBrowserNotes(storage, importNotes)).toBe(0)
    expect(importNotes).not.toHaveBeenCalled()
    expect(storage.has()).toBe(false)
  })

  it('does nothing in a browser that kept no notes', async () => {
    const importNotes = vi.fn()
    expect(await moveBrowserNotes(storageWith(), importNotes)).toBe(0)
    expect(importNotes).not.toHaveBeenCalled()
  })
})
