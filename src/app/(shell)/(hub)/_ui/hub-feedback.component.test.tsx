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
  it('lists every app’s open notes', async () => {
    render(<HubFeedback apps={apps} />)
    expect(await screen.findByRole('radio', { name: 'Open (2)' })).toBeChecked()
    expect(notes()).toHaveLength(2)
    expect(screen.getByText('Aligner Tracker · Photos')).toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: 'Filter by app' })).toBeInTheDocument()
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

  it('starts a new note on the app and kind the board is showing', async () => {
    render(<HubFeedback apps={apps} />)
    fireEvent.click(await screen.findByRole('radio', { name: 'Bugs' }))
    fireEvent.change(screen.getByRole('combobox', { name: 'Filter by app' }), {
      target: { value: 'aligner' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Add' }))
    const form = screen.getByRole('dialog', { name: 'New note' })
    expect(within(form).getByRole('combobox', { name: 'App' })).toHaveValue('aligner')
    expect(within(form).getByRole('radio', { name: 'Bug' })).toBeChecked()
  })

  it('starts on the first app as an idea with no filter picked', async () => {
    render(<HubFeedback apps={apps} />)
    await screen.findByRole('radio', { name: 'Open (2)' })
    fireEvent.click(screen.getByRole('button', { name: 'Add' }))
    const form = screen.getByRole('dialog', { name: 'New note' })
    expect(within(form).getByRole('combobox', { name: 'App' })).toHaveValue('shell')
    expect(within(form).getByRole('radio', { name: 'Idea' })).toBeChecked()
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
      closeRemark: null,
      followUpNote: null,
      closedByName: null,
      authorName: 'Sam',
      photoPath: null,
      photoUrl: null,
    }
    vi.spyOn(getFeedbackStore(), 'getSnapshot').mockReturnValue({
      notes: [written],
      hasFailed: false,
    })
    render(<HubFeedback apps={apps} />)
    expect(await screen.findByText('Sam · Calendar · Whole app')).toBeInTheDocument()
  })

  it('opens the prompt picker with every open note ticked', async () => {
    render(<HubFeedback apps={apps} />)
    await screen.findByRole('radio', { name: 'Open (2)' })
    fireEvent.click(screen.getByRole('button', { name: 'Generate prompt' }))
    const sheet = await screen.findByRole('dialog', { name: 'Generate prompt' })
    expect(within(sheet).getByText('2 of 2 selected')).toBeInTheDocument()
    expect(within(sheet).getByRole('button', { name: 'Copy prompt' })).toBeEnabled()
  })
})
