import { describe, expect, it } from 'vitest'
import type { FeedbackNote } from './feedback-note.entity'
import {
  fromFeedbackNote,
  restoreColumns,
  softDeleteColumns,
  toAuthorNames,
  toFeedbackNote,
} from './feedback.mappers'

const note: FeedbackNote = {
  id: 'n1',
  appSlug: 'aligner',
  screen: '/aligner/photos',
  kind: 'bug',
  body: 'Compare loses the second photo',
  status: 'open',
  createdAt: new Date('2026-12-12T10:00:00.000Z'),
  doneAt: null,
  closeRemark: null,
  followUpNote: null,
  closedByName: null,
  authorName: null,
  photoPath: null,
  photoUrl: null,
}

const row = {
  id: 'n1',
  app_slug: 'aligner',
  screen: '/aligner/photos',
  kind: 'bug',
  body: 'Compare loses the second photo',
  status: 'open',
  created_at: '2026-12-12T10:00:00.000Z',
  done_at: null,
  created_by: 'u2',
}

describe('feedback mappers', () => {
  it('reads a row as a note, with the name of whoever wrote it', () => {
    expect(toFeedbackNote(row, new Map([['u2', 'Sam']]))).toEqual({ ...note, authorName: 'Sam' })
  })

  it('leaves the name empty when the writer is not known', () => {
    expect(toFeedbackNote(row).authorName).toBeNull()
    expect(toFeedbackNote({ ...row, created_by: null }).authorName).toBeNull()
  })

  it('reads when a note was done', () => {
    const done = toFeedbackNote({ ...row, status: 'done', done_at: '2026-12-13T09:00:00.000Z' })
    expect(done.doneAt).toEqual(new Date('2026-12-13T09:00:00.000Z'))
  })

  it('throws on a row it does not recognise', () => {
    expect(() => toFeedbackNote({ ...row, kind: 'question' })).toThrow()
  })

  it('round-trips a note through the columns it writes', () => {
    const written = fromFeedbackNote(note, 'h1', 'u1')
    expect(written).not.toHaveProperty('created_by')
    expect(written).toMatchObject({ household_id: 'h1', done_by: null })
    expect(toFeedbackNote({ ...written, created_by: null })).toEqual(note)
  })

  it('reads and writes what is still wrong on a follow-up, with no one as closer', () => {
    const back = { ...note, status: 'follow_up' as const, followUpNote: 'No buzz' }
    const written = fromFeedbackNote(back, 'h1', 'u1')
    expect(written).toMatchObject({ status: 'follow_up', follow_up_note: 'No buzz', done_by: null })
    expect(toFeedbackNote({ ...written, created_by: null })).toEqual(back)
  })

  it('records who ticked a note off', () => {
    const done = { ...note, status: 'done' as const, doneAt: new Date('2026-12-13T09:00:00Z') }
    expect(fromFeedbackNote(done, 'h1', 'u1')).toMatchObject({
      done_at: '2026-12-13T09:00:00.000Z',
      done_by: 'u1',
    })
  })

  it('marks a row deleted, and brings it back', () => {
    expect(softDeleteColumns('u1', new Date('2026-12-14T05:00:00.000Z'))).toEqual({
      is_deleted: true,
      deleted_at: '2026-12-14T05:00:00.000Z',
      deleted_by: 'u1',
    })
    expect(restoreColumns()).toEqual({ is_deleted: false, deleted_at: null, deleted_by: null })
  })

  it('looks up names by user id', () => {
    expect(toAuthorNames([{ id: 'u1', display_name: 'Sam' }]).get('u1')).toBe('Sam')
  })
})
