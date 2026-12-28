import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  addNote,
  edit,
  importNotes,
  listNotes,
  remove,
  restore,
  setStatus,
} from './feedback.actions'

// Each action checks its input, then hands it to the use case of the signed-in person.
const app = vi.hoisted(() => ({
  list: vi.fn(),
  add: vi.fn(),
  setStatus: vi.fn(),
  edit: vi.fn(),
  remove: vi.fn(),
  restore: vi.fn(),
  importNotes: vi.fn(),
}))
const queries = vi.hoisted(() => ({ getSignedInFeedback: vi.fn() }))
vi.mock('./feedback.queries', () => queries)

const ID = '7f9c1c3e-5f43-4f0b-9a7e-2a0d4b1c6e11'
const OK = { ok: true, value: 'done' }
const INVALID = { ok: false, error: 'invalid-input' }
const draft = { appSlug: 'aligner', screen: '/aligner/photos', kind: 'bug', body: 'Photo lost' }
const saved = {
  ...draft,
  id: ID,
  status: 'open',
  createdAt: '2026-12-12T10:00:00.000Z',
  doneAt: null,
  closeRemark: null,
  followUpNote: null,
  closedByName: null,
}

beforeEach(() => {
  Object.values(app).forEach((useCase) => useCase.mockReset().mockResolvedValue(OK))
  queries.getSignedInFeedback.mockReset().mockResolvedValue(app)
})

describe('Feedback server actions', () => {
  it('pass valid input to the matching use case', async () => {
    expect(await listNotes()).toEqual(OK)
    expect(await listNotes({ appSlug: 'aligner' })).toEqual(OK)
    expect(await addNote(draft)).toEqual(OK)
    expect(await setStatus(ID, { status: 'wont_do', remark: ' Not needed ' })).toEqual(OK)
    expect(await edit(ID, { kind: 'bug', body: ' Still blank ', remark: '' })).toEqual(OK)
    expect(await remove(ID)).toEqual(OK)
    expect(await restore(ID)).toEqual(OK)
    expect(await importNotes([saved])).toEqual(OK)
    expect(app.add).toHaveBeenCalledWith({ ...draft, photo: null })
    expect(app.list).toHaveBeenNthCalledWith(1, {})
    expect(app.list).toHaveBeenNthCalledWith(2, { appSlug: 'aligner' })
    expect(app.setStatus).toHaveBeenCalledWith(ID, { status: 'wont_do', remark: 'Not needed' })
    expect(app.edit).toHaveBeenCalledWith(ID, { kind: 'bug', body: 'Still blank', remark: null })
    expect(app.importNotes).toHaveBeenCalledWith([
      {
        ...saved,
        createdAt: new Date(saved.createdAt),
        authorName: null,
        photoPath: null,
        photoUrl: null,
      },
    ])
  })

  it('turn away bad input before it reaches the database', async () => {
    expect(await addNote({ ...draft, kind: 'question' })).toEqual(INVALID)
    expect(await addNote({ ...draft, body: '   ' })).toEqual(INVALID)
    expect(
      await addNote({ ...draft, photo: { mimeType: 'image/jpeg', base64: 'x'.repeat(1_500_001) } }),
    ).toEqual(INVALID)
    expect(await setStatus(ID, 'done')).toEqual(INVALID)
    expect(await setStatus(ID, { status: 'later' })).toEqual(INVALID)
    expect(await setStatus(ID, { status: 'wont_do', remark: '' })).toEqual(INVALID)
    expect(await setStatus('not-a-uuid', { status: 'done' })).toEqual(INVALID)
    expect(await remove('sample-1')).toEqual(INVALID)
    expect(await restore(42)).toEqual(INVALID)
    expect(await importNotes([{ ...saved, id: 'sample-1' }])).toEqual(INVALID)
    expect(await importNotes(Array.from({ length: 501 }, () => saved))).toEqual(INVALID)
    expect(queries.getSignedInFeedback).not.toHaveBeenCalled()
  })

  it('throw on a list scope that is not an app slug', async () => {
    await expect(listNotes({ appSlug: 'Not A Slug' })).rejects.toThrow()
  })

  it('refuse to run for someone who is not signed in', async () => {
    queries.getSignedInFeedback.mockRejectedValue(new Error('feedback: not signed in'))
    await expect(addNote(draft)).rejects.toThrow('not signed in')
    await expect(listNotes()).rejects.toThrow('not signed in')
  })
})
