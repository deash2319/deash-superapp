import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { FeedbackNote } from '@/lib/feedback/feedback-note.entity'
import { getFeedbackStore, startSampleFeedback } from '@/lib/feedback/use-feedback.hook'
import { HubFeedback } from './hub-feedback.component'

const apps = [
  { slug: 'shell', name: 'Our Hub' },
  { slug: 'aligner', name: 'Aligner Tracker' },
  { slug: 'calendar', name: 'Calendar' },
]

const notes = () => within(screen.getByRole('list', { name: 'Notes' })).getAllByRole('listitem')

const toast = vi.hoisted(() => Object.assign(vi.fn(), { error: vi.fn() }))
vi.mock('@/lib/ui/toast', () => ({ toast }))

beforeEach(async () => {
  vi.restoreAllMocks()
  toast.mockClear()
  toast.error.mockClear()
  await startSampleFeedback('sample').ready()
})

describe('HubFeedback', () => {
  it('lists open notes with the app and screen they are about', async () => {
    render(<HubFeedback apps={apps} />)
    expect(await screen.findByRole('radio', { name: 'Open (2)' })).toBeChecked()
    expect(notes()).toHaveLength(2)
    expect(screen.getByText('Aligner Tracker · Photos')).toBeInTheDocument()
    expect(screen.getByText('Calendar · Week')).toBeInTheDocument()
  })

  it('narrows the list to bugs, or to one app', async () => {
    render(<HubFeedback apps={apps} />)
    fireEvent.click(await screen.findByRole('radio', { name: 'Bugs' }))
    expect(notes()).toHaveLength(1)

    fireEvent.click(screen.getByRole('radio', { name: 'All' }))
    fireEvent.change(screen.getByRole('combobox', { name: 'Filter by app' }), {
      target: { value: 'calendar' },
    })
    expect(notes()).toHaveLength(1)
    expect(screen.getByText('Calendar · Week')).toBeInTheDocument()
  })

  it('moves a note to Done once it has been worked on', async () => {
    render(<HubFeedback apps={apps} />)
    const [first] = await screen.findAllByRole('button', { name: 'Mark done' })
    fireEvent.click(first!)
    expect(await screen.findByRole('radio', { name: 'Open (1)' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('radio', { name: 'Done (2)' }))
    expect(notes()).toHaveLength(2)
  })

  it('takes a note written on the hub', async () => {
    await startSampleFeedback('empty').ready()
    render(<HubFeedback apps={apps} />)
    expect(await screen.findByText('Nothing open')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Add' }))
    fireEvent.change(screen.getByRole('combobox', { name: 'App' }), {
      target: { value: 'calendar' },
    })
    fireEvent.change(screen.getByRole('textbox', { name: 'Note' }), {
      target: { value: 'Show public holidays' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Save note' }))

    await waitFor(() => expect(notes()).toHaveLength(1))
    expect(screen.getByText('Calendar · Whole app')).toBeInTheDocument()
  })

  it('shows who wrote each note, so both of yours are told apart', async () => {
    const written: FeedbackNote = {
      id: 'n1',
      appSlug: 'calendar',
      screen: null,
      kind: 'idea',
      body: 'Public holidays',
      status: 'open',
      createdAt: new Date('2026-12-12T10:00:00Z'),
      doneAt: null,
      authorName: 'Sam',
    }
    vi.spyOn(getFeedbackStore(), 'getSnapshot').mockReturnValue({
      notes: [written],
      hasFailed: false,
    })
    render(<HubFeedback apps={apps} />)
    expect(await screen.findByText('Sam · Calendar · Whole app')).toBeInTheDocument()
  })

  it('offers to try again when the notes could not be read', async () => {
    vi.spyOn(getFeedbackStore(), 'getSnapshot').mockReturnValue({ notes: null, hasFailed: true })
    const reload = vi.spyOn(getFeedbackStore(), 'reload').mockResolvedValue()
    render(<HubFeedback apps={apps} />)
    expect(screen.getByRole('alert')).toHaveTextContent('Could not reach the database')
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(reload).toHaveBeenCalled()
  })

  it('says so when a change cannot reach the database', async () => {
    vi.spyOn(getFeedbackStore(), 'remove').mockResolvedValue({ ok: false, error: 'unreachable' })
    render(<HubFeedback apps={apps} />)
    const [first] = await screen.findAllByRole('button', { name: 'Delete' })
    fireEvent.click(first!)
    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        'Could not reach the database. Check your connection and try again.',
      ),
    )
    expect(notes()).toHaveLength(2)
  })

  it('offers Undo after a delete', async () => {
    render(<HubFeedback apps={apps} />)
    const [first] = await screen.findAllByRole('button', { name: 'Delete' })
    fireEvent.click(first!)
    await waitFor(() => expect(notes()).toHaveLength(1))
    expect(toast).toHaveBeenCalledWith('Note deleted', expect.anything())
  })
})
