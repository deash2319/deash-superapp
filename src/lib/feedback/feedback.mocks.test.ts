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

  it('has open and done notes, each done one after it was written', () => {
    const notes = createFeedbackMocks(now).map((row) => row.note)
    expect(notes.some((note) => note.status === 'open')).toBe(true)
    const done = notes.filter((note) => note.status === 'done')
    expect(done.length).toBeGreaterThan(0)
    for (const note of done)
      expect(note.doneAt!.getTime()).toBeGreaterThan(note.createdAt.getTime())
  })

  it('marks every sample note as a sample', () => {
    for (const { note } of createFeedbackMocks(now)) expect(note.body).toMatch(/^Sample: /)
  })
})
