import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { FeedbackNoteSheet } from './feedback-note-sheet'
import { getFeedbackStore, startSampleFeedback } from './use-feedback.hook'

const toast = vi.hoisted(() => Object.assign(vi.fn(), { error: vi.fn() }))
vi.mock('@/lib/ui/toast', () => ({ toast }))

beforeEach(async () => {
  toast.mockClear()
  await startSampleFeedback('sample').ready()
})

const noteById = (id: string, appSlug?: string) =>
  getFeedbackStore(appSlug)
    .getSnapshot()
    .notes!.find((note) => note.id === id)!

it('shows nothing without a note', () => {
  render(<FeedbackNoteSheet note={null} appName="" onClose={() => {}} />)
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
})

it('shows a closed note in full, with who closed it and the remark', () => {
  render(
    <FeedbackNoteSheet
      note={{ ...noteById('sample-4'), closedByName: 'Deon' }}
      appName="Aligner Tracker"
      onClose={() => {}}
    />,
  )
  const dialog = screen.getByRole('dialog', { name: 'Idea note' })
  const closed = within(dialog).getByRole('region', { name: 'How it was closed' })
  expect(within(closed).getByText("Won't do")).toBeInTheDocument()
  expect(within(closed).getByText(/Closed by Deon on/)).toBeInTheDocument()
  expect(within(closed).getByText('Sample: only the wearer logs trays.')).toBeInTheDocument()
  expect(within(dialog).getByRole('button', { name: 'Reopen' })).toBeInTheDocument()
})

it('starts the next close from the remark a reopened note kept', () => {
  render(
    <FeedbackNoteSheet
      note={{ ...noteById('sample-1'), closeRemark: 'Earlier remark' }}
      appName="Aligner Tracker"
      onClose={() => {}}
    />,
  )
  expect(screen.getByRole('textbox', { name: 'Remark (optional)' })).toHaveValue('Earlier remark')
})

it("closes through the app's own store inside an app", async () => {
  await getFeedbackStore('aligner').ready()
  const onClose = vi.fn()
  render(
    <FeedbackNoteSheet
      note={noteById('sample-1', 'aligner')}
      appName=""
      storeAppSlug="aligner"
      onClose={onClose}
    />,
  )
  fireEvent.click(screen.getByRole('button', { name: 'Close note' }))
  await waitFor(() => expect(noteById('sample-1', 'aligner').status).toBe('done'))
  expect(onClose).toHaveBeenCalled()
})

it('parks an open note in the backlog, with Undo back to open', async () => {
  const onClose = vi.fn()
  render(<FeedbackNoteSheet note={noteById('sample-1')} appName="Aligner" onClose={onClose} />)
  fireEvent.click(screen.getByRole('button', { name: 'Move to backlog' }))
  await waitFor(() => expect(noteById('sample-1').status).toBe('backlog'))
  expect(onClose).toHaveBeenCalled()
  const [message, options] = toast.mock.calls.at(-1)!
  expect(message).toBe('Moved to backlog')
  options.action.onClick()
  await waitFor(() => expect(noteById('sample-1').status).toBe('open'))
})

it('brings a backlog note back to open, and can still close it from there', async () => {
  await getFeedbackStore().setStatus('sample-1', { status: 'backlog' })
  render(<FeedbackNoteSheet note={noteById('sample-1')} appName="Aligner" onClose={() => {}} />)
  expect(screen.getByRole('button', { name: 'Close note' })).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Move back to open' }))
  await waitFor(() => expect(noteById('sample-1').status).toBe('open'))
})

it('shows the screenshot, opening full size, or says it could not load', () => {
  const note = noteById('sample-1')
  const { unmount } = render(
    <FeedbackNoteSheet
      note={{ ...note, photoPath: 'p.jpg', photoUrl: 'https://signed/p' }}
      appName="Aligner"
      onClose={() => {}}
    />,
  )
  const picture = screen.getByRole('img', { name: 'Screenshot attached to the note' })
  expect(picture).toHaveAttribute('src', 'https://signed/p')
  expect(picture.closest('a')).toHaveAttribute('href', 'https://signed/p')
  unmount()
  render(
    <FeedbackNoteSheet
      note={{ ...note, photoPath: 'p.jpg', photoUrl: null }}
      appName="Aligner"
      onClose={() => {}}
    />,
  )
  expect(screen.getByText(/screenshot could not be loaded/)).toBeInTheDocument()
})
