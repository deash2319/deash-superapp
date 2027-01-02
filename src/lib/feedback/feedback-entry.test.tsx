import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, expect, it } from 'vitest'
import { FeedbackEntry } from './feedback-entry'
import { rememberScreen } from './feedback-screen'
import { getFeedbackStore, startSampleFeedback } from './use-feedback.hook'

const screens = [
  { path: '/aligner', label: 'Today' },
  { path: '/aligner/photos', label: 'Photos' },
]

beforeEach(async () => {
  sessionStorage.clear()
  await startSampleFeedback('empty').ready()
})

it('files a note against the screen seen before Settings', async () => {
  rememberScreen('aligner', '/aligner/photos/compare')
  render(<FeedbackEntry appSlug="aligner" screens={screens} />)

  fireEvent.click(screen.getByRole('button', { name: 'Write a note' }))
  expect(screen.getByRole('combobox', { name: 'About' })).toHaveValue('/aligner/photos')

  fireEvent.click(screen.getByRole('radio', { name: 'Bug' }))
  fireEvent.change(screen.getByRole('textbox', { name: 'Note' }), {
    target: { value: 'Compare loses the second photo' },
  })
  fireEvent.click(screen.getByRole('button', { name: 'Save note' }))

  await waitFor(() =>
    expect(getFeedbackStore('aligner').getSnapshot().notes).toMatchObject([
      {
        appSlug: 'aligner',
        screen: '/aligner/photos',
        kind: 'bug',
        body: 'Compare loses the second photo',
      },
    ]),
  )
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  expect(
    within(screen.getByRole('list', { name: 'Notes' })).getByText('Compare loses the second photo'),
  ).toBeInTheDocument()
})

it("lists only this app's notes", async () => {
  await startSampleFeedback('sample').ready()
  render(<FeedbackEntry appSlug="calendar" screens={screens} />)
  expect(await screen.findByRole('tab', { name: 'Open 1' })).toBeInTheDocument()
  expect(within(screen.getByRole('list', { name: 'Notes' })).getAllByRole('listitem')).toHaveLength(
    1,
  )
  expect(screen.queryByText(/compare view/)).not.toBeInTheDocument()
})

it('only saves once something is written', () => {
  render(<FeedbackEntry appSlug="aligner" screens={screens} />)
  fireEvent.click(screen.getByRole('button', { name: 'Write a note' }))
  expect(screen.getByRole('combobox', { name: 'About' })).toHaveValue('')
  expect(screen.getByRole('button', { name: 'Save note' })).toBeDisabled()
})

it('has no way to other apps’ feedback', () => {
  render(<FeedbackEntry appSlug="aligner" screens={screens} />)
  expect(screen.queryByRole('link', { name: /feedback/i })).not.toBeInTheDocument()
})

it('starts a new note as an idea', () => {
  render(<FeedbackEntry appSlug="aligner" screens={screens} />)
  fireEvent.click(screen.getByRole('button', { name: 'Write a note' }))
  const form = screen.getByRole('dialog', { name: 'New note' })
  expect(within(form).getByRole('radio', { name: 'Idea' })).toBeChecked()
})

it('shows five notes first, then all of them', async () => {
  const store = getFeedbackStore('aligner')
  for (const body of ['1', '2', '3', '4', '5', '6'])
    await store.add({ appSlug: 'aligner', screen: null, kind: 'idea', body: `Note ${body}` })
  render(<FeedbackEntry appSlug="aligner" screens={screens} />)
  await waitFor(() => expect(screen.getAllByRole('listitem')).toHaveLength(5))
  fireEvent.click(screen.getByRole('button', { name: 'Show all 6' }))
  expect(screen.getAllByRole('listitem')).toHaveLength(6)
})

it('leaves its heading and frame to a panel that is titled Feedback already', () => {
  render(<FeedbackEntry appSlug="aligner" screens={screens} isInPanel />)
  expect(screen.queryByRole('heading', { name: 'Feedback' })).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Write a note' })).toBeInTheDocument()
})
