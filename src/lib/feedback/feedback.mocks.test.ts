import { describe, expect, it } from 'vitest'
import { feedbackNoteSchema } from './feedback-note.entity'
import { createFeedbackMocks } from './feedback.mocks'

const now = new Date('2026-12-12T10:00:00Z')

describe('createFeedbackMocks', () => {
  it('only holds notes the app itself could have saved', () => {
    for (const { note } of createFeedbackMocks(now)) {
      expect(feedbackNoteSchema.safeParse(note).success).toBe(true)
    }
  })

  it("has open, done and won't do notes, each closed one after it was written", () => {
    const notes = createFeedbackMocks(now).map((row) => row.note)
    expect(new Set(notes.map((note) => note.status))).toEqual(new Set(['open', 'done', 'wont_do']))
    for (const note of notes.filter((each) => each.status !== 'open'))
      expect(note.doneAt!.getTime()).toBeGreaterThan(note.createdAt.getTime())
  })

  it("gives every won't do note a remark", () => {
    const wontDo = createFeedbackMocks(now).filter((row) => row.note.status === 'wont_do')
    for (const { note } of wontDo) expect(note.closeRemark).toBeTruthy()
  })

  it('marks every sample note as a sample', () => {
    for (const { note } of createFeedbackMocks(now)) expect(note.body).toMatch(/^Sample: /)
  })
})
