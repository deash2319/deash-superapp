import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import type { FeedbackNote } from './feedback-note.entity'
import { COPY_FAILED_COPY, FeedbackPromptPicker } from './feedback-prompt-picker'

const toast = vi.hoisted(() => Object.assign(vi.fn(), { error: vi.fn() }))
vi.mock('@/lib/ui/toast', () => ({ toast }))

const apps = [
  { slug: 'aligner', name: 'Aligner Tracker' },
  { slug: 'calendar', name: 'Calendar' },
]

const note = (overrides: Partial<FeedbackNote>): FeedbackNote => ({
  id: '11111111-0000-4000-8000-000000000000',
  appSlug: 'aligner',
  screen: null,
  kind: 'bug',
  body: 'Compare is blank',
  status: 'open',
  createdAt: new Date('2026-12-13T04:00:00Z'),
  doneAt: null,
  closeRemark: null,
  followUpNote: null,
  closedByName: null,
  authorName: 'Ashleigh',
  photoPath: null,
  photoUrl: null,
  ...overrides,
})

const notes = [
  note({}),
  note({
    id: '22222222-0000-4000-8000-000000000000',
    appSlug: 'calendar',
    kind: 'idea',
    body: 'Show holidays',
  }),
  note({
    id: '33333333-0000-4000-8000-000000000000',
    body: 'Already fixed',
    status: 'done',
    doneAt: new Date(),
  }),
]

const preview = () =>
  within(screen.getByRole('region', { name: 'Prompt preview' })).getByText(/# Feedback/)
const writeText = vi.fn()

beforeEach(() => {
  toast.mockClear()
  toast.error.mockClear()
  writeText.mockReset().mockResolvedValue(undefined)
  Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
})

it('ticks every open note, grouped by app, and leaves closed ones out', () => {
  render(<FeedbackPromptPicker notes={notes} apps={apps} />)
  expect(screen.getByText('2 of 2 selected')).toBeInTheDocument()
  const aligner = screen.getByRole('group', { name: 'Aligner Tracker' })
  expect(within(aligner).getByRole('checkbox', { name: /Compare is blank/ })).toBeChecked()
  expect(within(aligner).getByText('Bug')).toBeInTheDocument()
  const calendar = screen.getByRole('group', { name: 'Calendar' })
  expect(within(calendar).getByRole('checkbox', { name: /Show holidays/ })).toBeChecked()
  expect(within(calendar).getByText('Idea')).toBeInTheDocument()
  expect(screen.queryByText('Already fixed')).not.toBeInTheDocument()
  expect(preview()).toHaveTextContent('B1 · Aligner Tracker › Whole app')
  expect(preview()).toHaveTextContent('ref 22222222')
})

it('leaves backlog notes out of the prompt', () => {
  const parked = note({
    id: '44444444-0000-4000-8000-000000000000',
    body: 'AI compare in millimetres',
    status: 'backlog',
  })
  render(<FeedbackPromptPicker notes={[...notes, parked]} apps={apps} />)
  expect(screen.getByText('2 of 2 selected')).toBeInTheDocument()
  expect(screen.queryByText('AI compare in millimetres')).not.toBeInTheDocument()
})

it('drops an unticked note from the count and the preview', () => {
  render(<FeedbackPromptPicker notes={notes} apps={apps} />)
  fireEvent.click(screen.getByRole('checkbox', { name: /Show holidays/ }))
  expect(screen.getByText('1 of 2 selected')).toBeInTheDocument()
  expect(preview()).not.toHaveTextContent('Show holidays')
  expect(preview()).not.toHaveTextContent('## Ideas')
})

it('selects none and all', () => {
  render(<FeedbackPromptPicker notes={notes} apps={apps} />)
  fireEvent.click(screen.getByRole('button', { name: 'Select none' }))
  expect(screen.getByText('0 of 2 selected')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Copy prompt' })).toBeDisabled()
  fireEvent.click(screen.getByRole('button', { name: 'Select all' }))
  expect(screen.getByText('2 of 2 selected')).toBeInTheDocument()
})

it('copies the prompt shown, and changes no note', async () => {
  const before = structuredClone(notes)
  render(<FeedbackPromptPicker notes={notes} apps={apps} />)
  fireEvent.click(screen.getByRole('button', { name: 'Copy prompt' }))
  await waitFor(() => expect(writeText).toHaveBeenCalledWith(preview().textContent))
  expect(toast).toHaveBeenCalledWith('Prompt copied with 2 notes')
  expect(notes).toEqual(before)
})

it('says so when the phone will not copy', async () => {
  writeText.mockRejectedValue(new Error('denied'))
  render(<FeedbackPromptPicker notes={notes} apps={apps} />)
  fireEvent.click(screen.getByRole('button', { name: 'Copy prompt' }))
  await waitFor(() => expect(toast.error).toHaveBeenCalledWith(COPY_FAILED_COPY))
})

it('says when nothing is open to pick', () => {
  render(<FeedbackPromptPicker notes={[notes[2]!]} apps={apps} />)
  expect(screen.getByText('Nothing open')).toBeInTheDocument()
})
