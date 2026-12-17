import { describe, expect, it } from 'vitest'
import { addNote } from './feedback-add-note.use-case'
import { createMemoryFeedbackNoteRepository } from './feedback-note.memory-repository'
import { createMemoryPhotoBucket } from '@/lib/photo/photo-bucket.memory-repository'

const now = new Date('2026-12-12T10:00:00Z')
const setup = () => {
  const notes = createMemoryFeedbackNoteRepository()
  const photos = createMemoryPhotoBucket()
  return { notes, photos, add: addNote({ notes, photos, newId: () => 'n1', now: () => now }) }
}

describe('addNote', () => {
  it('saves an open note with the app and screen it is about', async () => {
    const { notes, add } = setup()
    const result = await add({
      appSlug: 'aligner',
      screen: '/aligner/photos',
      kind: 'bug',
      body: ' Compare loses the second photo ',
    })
    expect(result).toEqual({
      ok: true,
      value: {
        id: 'n1',
        appSlug: 'aligner',
        screen: '/aligner/photos',
        kind: 'bug',
        body: 'Compare loses the second photo',
        status: 'open',
        createdAt: now,
        doneAt: null,
        closeRemark: null,
        followUpNote: null,
        closedByName: null,
        authorName: null,
        photoPath: null,
        photoUrl: null,
      },
    })
    expect(await notes.list()).toHaveLength(1)
  })

  it('keeps an attached screenshot as the note photo, named after the note', async () => {
    const { notes, photos, add } = setup()
    const photo = { mimeType: 'image/jpeg', base64: 'c2hvdA==' } as const
    const result = await add({ appSlug: 'macros', screen: null, kind: 'bug', body: 'Chips', photo })
    expect(result).toMatchObject({ ok: true, value: { photoPath: 'n1.jpg' } })
    expect(await notes.findById('n1')).toMatchObject({ photoPath: 'n1.jpg' })
    expect(await photos.urlsFor(['n1.jpg'])).toEqual({
      'n1.jpg': 'data:image/jpeg;base64,c2hvdA==',
    })
  })

  it('refuses a photo that is not a shrunk JPEG', async () => {
    const { add } = setup()
    const photo = { mimeType: 'image/heic', base64: 'x' }
    // @ts-expect-error the phone always sends a JPEG; anything else is refused
    expect(await add({ appSlug: 'macros', screen: null, kind: 'bug', body: 'x', photo })).toEqual({
      ok: false,
      error: 'invalid-input',
    })
  })

  it('refuses a blank note and saves nothing', async () => {
    const { notes, add } = setup()
    const result = await add({ appSlug: 'aligner', screen: null, kind: 'idea', body: '  ' })
    expect(result).toEqual({ ok: false, error: 'invalid-input' })
    expect(await notes.list()).toEqual([])
  })
})
