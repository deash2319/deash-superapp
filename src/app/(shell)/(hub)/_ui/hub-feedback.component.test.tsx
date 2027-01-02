import { fireEvent, render, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { FeedbackNote } from '@/lib/feedback/feedback-note.entity'
import { rememberScreen } from '@/lib/feedback/feedback-screen'
import { getFeedbackStore, startSampleFeedback } from '@/lib/feedback/use-feedback.hook'
import { HubFeedback } from './hub-feedback.component'

const apps = [
  { slug: 'shell', name: 'Our Hub' },
  { slug: 'aligner', name: 'Aligner Tracker' },
  { slug: 'calendar', name: 'Calendar' },
]

const toast = vi.hoisted(() => Object.assign(vi.fn(), { error: vi.fn() }))
vi.mock('@/lib/ui/toast', () => ({ toast }))

beforeEach(async () => {
  vi.restoreAllMocks()
  toast.mockClear()
  toast.error.mockClear()
  localStorage.clear()
  await startSampleFeedback('sample').ready()
})

describe('HubFeedback', () => {
  it('lists every app’s open notes under its name, with no filters', async () => {
    render(<HubFeedback apps={apps} />)
    expect(await screen.findByRole('tab', { name: 'Open 2' })).toBeInTheDocument()
    expect(screen.getByRole('region', { name: /^Aligner Tracker/ })).toBeInTheDocument()
    expect(screen.getByRole('region', { name: /^Calendar/ })).toBeInTheDocument()
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument()
    expect(screen.queryByRole('radio')).not.toBeInTheDocument()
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

    const calendar = await screen.findByRole('region', { name: 'Calendar 1' })
    expect(within(calendar).getByText('Show public holidays')).toBeInTheDocument()
  })

  it('starts a new note as an idea about the app opened last on this device', async () => {
    rememberScreen('calendar', '/calendar/week')
    render(<HubFeedback apps={apps} />)
    fireEvent.click(screen.getByRole('button', { name: 'Add' }))
    const form = screen.getByRole('dialog', { name: 'New note' })
    expect(within(form).getByRole('combobox', { name: 'App' })).toHaveValue('calendar')
    expect(within(form).getByRole('radio', { name: 'Idea' })).toBeChecked()
  })

  it.each([
    ['no app was opened', null],
    ['the last one is no longer there', 'retired'],
  ])('starts a new note on Our Hub when %s', (_, slug) => {
    if (slug) rememberScreen(slug, `/${slug}`)
    render(<HubFeedback apps={[...apps].reverse()} />)
    fireEvent.click(screen.getByRole('button', { name: 'Add' }))
    expect(screen.getByRole('combobox', { name: 'App' })).toHaveValue('shell')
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
    const calendar = await screen.findByRole('region', { name: 'Calendar 1' })
    expect(within(calendar).getByText('Sam')).toBeInTheDocument()
  })

  it('opens the prompt picker with every open note ticked', async () => {
    render(<HubFeedback apps={apps} />)
    await screen.findByRole('tab', { name: 'Open 2' })
    fireEvent.click(screen.getByRole('button', { name: 'Generate prompt' }))
    const sheet = await screen.findByRole('dialog', { name: 'Generate prompt' })
    expect(within(sheet).getByText('2 of 2 selected')).toBeInTheDocument()
    expect(within(sheet).getByRole('button', { name: 'Copy prompt' })).toBeEnabled()
  })
})
