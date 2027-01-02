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

it('sends a done note back as a follow-up with what is still wrong, with Undo', async () => {
  const onClose = vi.fn()
  render(<FeedbackNoteSheet note={noteById('sample-3')} appName="Our Hub" onClose={onClose} />)
  fireEvent.click(screen.getByRole('button', { name: 'Not fixed yet' }))
  const send = screen.getByRole('button', { name: 'Send back as follow-up' })
  expect(send).toBeDisabled()
  fireEvent.change(screen.getByRole('textbox', { name: "What's still wrong?" }), {
    target: { value: 'The count is missing on the phone' },
  })
  fireEvent.click(send)
  await waitFor(() => expect(onClose).toHaveBeenCalled())
  expect(noteById('sample-3')).toMatchObject({
    status: 'follow_up',
    doneAt: null,
    followUpNote: 'The count is missing on the phone',
    closeRemark: 'Sample: added the count to the Feedback tab.',
  })
  const [, options] = toast.mock.calls.at(-1)!
  ;(options as { action: { onClick: () => void } }).action.onClick()
  await waitFor(() => expect(noteById('sample-3').status).toBe('done'))
})

it("offers no follow-up on a note closed as won't do", () => {
  render(<FeedbackNoteSheet note={noteById('sample-4')} appName="" onClose={() => {}} />)
  expect(screen.queryByRole('button', { name: 'Not fixed yet' })).not.toBeInTheDocument()
})

it('shows a follow-up with what was tried and what is still wrong, ready to close again', () => {
  render(
    <FeedbackNoteSheet
      note={{
        ...noteById('sample-3'),
        status: 'follow_up',
        doneAt: null,
        followUpNote: 'Still no count',
      }}
      appName="Our Hub"
      onClose={() => {}}
    />,
  )
  const section = screen.getByRole('region', { name: 'Follow-up' })
  expect(within(section).getByText('Follow up')).toBeInTheDocument()
  expect(
    within(section).getByText('Sample: added the count to the Feedback tab.'),
  ).toBeInTheDocument()
  expect(within(section).getByText('Still no count')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Close note' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: /Move to backlog/ })).toBeInTheDocument()
})

it('edits a note after it was sent: its words, idea or bug, and its remark', async () => {
  const onClose = vi.fn()
  render(
    <FeedbackNoteSheet note={noteById('sample-1')} appName="Aligner Tracker" onClose={onClose} />,
  )
  fireEvent.click(screen.getByRole('button', { name: 'Edit note' }))
  const form = screen.getByRole('form', { name: 'Edit note' })
  fireEvent.click(within(form).getByLabelText('Bug'))
  fireEvent.change(within(form).getByRole('textbox', { name: 'Note' }), {
    target: { value: 'Written again' },
  })
  fireEvent.change(within(form).getByRole('textbox', { name: 'Remark (optional)' }), {
    target: { value: 'More detail' },
  })
  fireEvent.click(within(form).getByRole('button', { name: 'Save changes' }))
  await waitFor(() => expect(toast).toHaveBeenCalledWith('Note saved', expect.anything()))
  expect(noteById('sample-1')).toMatchObject({
    kind: 'bug',
    body: 'Written again',
    closeRemark: 'More detail',
  })
  expect(onClose).not.toHaveBeenCalled()
})

it('shows the remark of an open note', () => {
  render(
    <FeedbackNoteSheet
      note={{ ...noteById('sample-1'), closeRemark: 'More detail' }}
      appName="Aligner Tracker"
      onClose={() => {}}
    />,
  )
  const remark = screen.getByRole('region', { name: 'Remark' })
  expect(within(remark).getByText('More detail')).toBeInTheDocument()
})

it('hides the close form while editing, so only one remark box shows', () => {
  render(
    <FeedbackNoteSheet note={noteById('sample-1')} appName="Aligner Tracker" onClose={() => {}} />,
  )
  fireEvent.click(screen.getByRole('button', { name: 'Edit note' }))
  expect(screen.getAllByRole('textbox', { name: /^Remark/ })).toHaveLength(1)
  expect(screen.queryByRole('button', { name: 'Close note' })).not.toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
  expect(screen.getByRole('button', { name: 'Close note' })).toBeInTheDocument()
})

it('leaves editing with Cancel, changing nothing', () => {
  render(
    <FeedbackNoteSheet note={noteById('sample-1')} appName="Aligner Tracker" onClose={() => {}} />,
  )
  fireEvent.click(screen.getByRole('button', { name: 'Edit note' }))
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
  expect(screen.queryByRole('form', { name: 'Edit note' })).not.toBeInTheDocument()
})
