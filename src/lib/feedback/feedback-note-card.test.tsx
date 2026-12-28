import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { FeedbackNoteCard } from './feedback-note-card'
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

const show = (overrides: Partial<FeedbackNote> = {}, showApp = true) => {
  const onOpen = vi.fn()
  render(
    <ul>
      <FeedbackNoteCard
        note={{ ...note, ...overrides }}
        appName="Aligner Tracker"
        showApp={showApp}
        onOpen={onOpen}
      />
    </ul>,
  )
  return onOpen
}

it('shows the kind, who wrote it, where and when, and opens on tap', () => {
  const onOpen = show()
  expect(screen.getByText('Bug')).toBeInTheDocument()
  expect(screen.getByText('Ashleigh · Aligner Tracker · Photos')).toBeInTheDocument()
  expect(screen.getByText('12 Dec')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: /Compare is blank/ }))
  expect(onOpen).toHaveBeenCalled()
})

it("leaves the app's name out inside that app", () => {
  show({}, false)
  expect(screen.getByText('Ashleigh · Photos')).toBeInTheDocument()
})

it('shows how a closed note was closed, with its remark', () => {
  show({
    status: 'wont_do',
    doneAt: new Date('2026-12-14T04:00:00Z'),
    closeRemark: 'Not worth it',
  })
  expect(screen.getByText("Won't do")).toBeInTheDocument()
  expect(screen.getByText('Closed 14 Dec')).toBeInTheDocument()
  expect(screen.getByText('Not worth it')).toBeInTheDocument()
})

it('keeps the remark of a reopened note out of the card', () => {
  show({ closeRemark: 'Earlier remark' })
  expect(screen.queryByText('Earlier remark')).not.toBeInTheDocument()
})

it('marks a note that has a screenshot', () => {
  show({ photoPath: 'n.jpg' })
  expect(screen.getByRole('img', { name: 'Has a screenshot' })).toBeInTheDocument()
})

it('marks a follow-up and shows what is still wrong', () => {
  show({ status: 'follow_up', closeRemark: 'Push at rest end', followUpNote: 'No buzz on iPhone' })
  expect(screen.getByText('Follow up')).toBeInTheDocument()
  expect(screen.getByText('Still wrong: No buzz on iPhone')).toBeInTheDocument()
  expect(screen.queryByText('Push at rest end')).not.toBeInTheDocument()
})

it('shows the remark of an open note too', () => {
  show({ closeRemark: 'Appearance in Settings can go' })
  expect(screen.getByText('Remark: Appearance in Settings can go')).toBeInTheDocument()
})
