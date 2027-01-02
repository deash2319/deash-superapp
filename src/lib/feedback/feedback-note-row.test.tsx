import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { FeedbackNoteRow } from './feedback-note-row'
import type { FeedbackNote } from './feedback-note.entity'

const note: FeedbackNote = {
  id: 'n1',
  appSlug: 'aligner',
  screen: '/aligner/photos',
  kind: 'bug',
  body: 'Compare is blank',
  status: 'open',
  createdAt: new Date('2026-12-12T04:00:00Z'),
  doneAt: null,
  closeRemark: null,
  followUpNote: null,
  closedByName: null,
  authorName: 'Ashleigh',
  photoPath: null,
  photoUrl: null,
}

const show = (overrides: Partial<FeedbackNote> = {}) => {
  const onOpen = vi.fn()
  render(
    <ul>
      <FeedbackNoteRow note={{ ...note, ...overrides }} onOpen={onOpen} />
    </ul>,
  )
  return onOpen
}

it('says the kind, the note and who wrote it, and opens on tap', () => {
  const onOpen = show()
  const row = screen.getByRole('button', { name: /^Bug: ?Compare is blank/ })
  expect(screen.getByText('Ashleigh')).toBeInTheDocument()
  fireEvent.click(row)
  expect(onOpen).toHaveBeenCalled()
})

it('is tall enough to tap, and keeps a long note to two lines', () => {
  show({ kind: 'idea' })
  expect(screen.getByRole('button', { name: /^Idea:/ })).toHaveClass('min-h-11')
  expect(screen.getByText('Compare is blank')).toHaveClass('line-clamp-2')
})

it('leaves the writer out of a note from before names were kept', () => {
  show({ authorName: null })
  expect(screen.queryByText('Ashleigh')).not.toBeInTheDocument()
})

it('shows the remark in one line, on an open note and on a done one', () => {
  show({ closeRemark: 'Appearance in Settings can go' })
  expect(screen.getByText('Appearance in Settings can go')).toHaveClass('truncate')
  show({ status: 'done', doneAt: new Date(), closeRemark: 'Remembers the tray' })
  expect(screen.getByText('Remembers the tray')).toBeInTheDocument()
  expect(screen.queryByText('Done')).not.toBeInTheDocument()
})

it("keeps the badge of a note closed as won't do, with the reason", () => {
  show({ status: 'wont_do', doneAt: new Date(), closeRemark: 'Not worth it' })
  expect(screen.getByText("Won't do")).toBeInTheDocument()
  expect(screen.getByText('Not worth it')).toBeInTheDocument()
})

it('marks a follow-up and shows what is still wrong, not what was tried', () => {
  show({ status: 'follow_up', closeRemark: 'Push at rest end', followUpNote: 'No buzz on iPhone' })
  expect(screen.getByText('Follow up')).toBeInTheDocument()
  expect(screen.getByText('Still wrong: No buzz on iPhone')).toBeInTheDocument()
  expect(screen.queryByText('Push at rest end')).not.toBeInTheDocument()
})
