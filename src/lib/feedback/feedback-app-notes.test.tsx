import { fireEvent, render, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { FeedbackAppNotes } from './feedback-app-notes'
import type { FeedbackNote } from './feedback-note.entity'
import type { FeedbackState } from './feedback.store'
import { getFeedbackStore, startSampleFeedback } from './use-feedback.hook'

// Sample notes stand in for the database; the server actions are never reached.
vi.mock('./feedback.actions', () => ({
  listNotes: vi.fn(),
  addNote: vi.fn(),
  setStatus: vi.fn(),
  remove: vi.fn(),
  restore: vi.fn(),
  importNotes: vi.fn(),
}))

const note = (id: string, overrides: Partial<FeedbackNote> = {}): FeedbackNote => ({
  id,
  appSlug: 'aligner',
  screen: '/aligner/photos',
  kind: 'idea',
  body: `Note ${id}`,
  status: 'open',
  createdAt: new Date(`2026-12-${10 + Number(id)}T10:00:00Z`),
  doneAt: null,
  authorName: null,
  ...overrides,
})

const showing = (state: FeedbackState) => {
  vi.spyOn(getFeedbackStore(), 'getSnapshot').mockReturnValue(state)
  return render(<FeedbackAppNotes appSlug="aligner" />)
}

beforeEach(async () => {
  vi.restoreAllMocks()
  await startSampleFeedback('empty').ready()
})

describe('FeedbackAppNotes', () => {
  it("lists the app's open notes, newest first, with who wrote each", () => {
    showing({
      notes: [
        note('1', { authorName: 'Sam' }),
        note('2', { kind: 'bug', body: 'Compare loses a photo' }),
        note('3', { appSlug: 'calendar' }),
        note('4', { status: 'done', doneAt: new Date() }),
      ],
      hasFailed: false,
    })
    const items = within(screen.getByRole('list', { name: 'Open notes' })).getAllByRole('listitem')
    expect(items.map((item) => item.textContent)).toEqual([
      expect.stringContaining('BugPhotos'),
      expect.stringContaining('Sam · Photos'),
    ])
    expect(items[0]).toHaveTextContent('Compare loses a photo')
  })

  it('shows the first few and says how many more are on the hub', () => {
    showing({
      notes: ['1', '2', '3', '4', '5', '6', '7'].map((id) => note(id)),
      hasFailed: false,
    })
    expect(screen.getAllByRole('listitem')).toHaveLength(5)
    expect(screen.getByText('2 more notes in Feedback on Our Hub.')).toBeInTheDocument()
  })

  it('says when the app has no open notes', () => {
    showing({ notes: [note('1', { appSlug: 'calendar' })], hasFailed: false })
    expect(screen.getByText('No open notes about this app.')).toBeInTheDocument()
  })

  it('says it is loading until the notes arrive', () => {
    showing({ notes: null, hasFailed: false })
    expect(screen.getByRole('status')).toHaveTextContent('Loading notes')
  })

  it('offers to try again when the notes could not be read', () => {
    const reload = vi.spyOn(getFeedbackStore(), 'reload').mockResolvedValue()
    showing({ notes: null, hasFailed: true })
    expect(screen.getByRole('alert')).toHaveTextContent('Could not load the notes.')
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(reload).toHaveBeenCalled()
  })
})
