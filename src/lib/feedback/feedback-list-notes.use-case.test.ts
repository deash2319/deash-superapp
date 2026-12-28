import { expect, it, vi } from 'vitest'
import { listNotes } from './feedback-list-notes.use-case'
import type { FeedbackNote } from './feedback-note.entity'
import { createMemoryFeedbackNoteRepository } from './feedback-note.memory-repository'
import { createMemoryPhotoBucket } from '@/lib/photo/photo-bucket.memory-repository'

const note = (id: string, photoPath: string | null): FeedbackNote => ({
  id,
  appSlug: 'macros',
  screen: null,
  kind: 'bug',
  body: 'Chips overlap',
  status: 'open',
  createdAt: new Date('2026-12-15T10:00:00Z'),
  doneAt: null,
  closeRemark: null,
  followUpNote: null,
  closedByName: null,
  authorName: null,
  photoPath,
  photoUrl: null,
})

it('adds an address for each screenshot, signing them all at once', async () => {
  const notes = createMemoryFeedbackNoteRepository({
    seed: [
      { note: note('a', 'a.jpg'), isDeleted: false },
      { note: note('b', null), isDeleted: false },
    ],
  })
  const photos = createMemoryPhotoBucket()
  await photos.save('a.jpg', { mimeType: 'image/jpeg', base64: 'eA==' })
  const urlsFor = vi.spyOn(photos, 'urlsFor')
  const listed = await listNotes({ notes, photos })()
  expect(listed.find((n) => n.id === 'a')?.photoUrl).toBe('data:image/jpeg;base64,eA==')
  expect(listed.find((n) => n.id === 'b')?.photoUrl).toBeNull()
  expect(urlsFor).toHaveBeenCalledTimes(1)
})

it('asks for no addresses when no note has a photo, and passes the scope on', async () => {
  const notes = createMemoryFeedbackNoteRepository({
    seed: [{ note: note('b', null), isDeleted: false }],
  })
  const photos = createMemoryPhotoBucket()
  const urlsFor = vi.spyOn(photos, 'urlsFor')
  expect(await listNotes({ notes, photos })({ appSlug: 'aligner' })).toEqual([])
  expect(urlsFor).not.toHaveBeenCalled()
})
