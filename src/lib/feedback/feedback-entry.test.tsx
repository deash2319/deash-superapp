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
    expect(getFeedbackStore().getSnapshot().notes).toMatchObject([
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
    within(screen.getByRole('list', { name: 'Open notes' })).getByText(
      'Compare loses the second photo',
    ),
  ).toBeInTheDocument()
})

it("lists the app's open notes", async () => {
  await startSampleFeedback('sample').ready()
  render(<FeedbackEntry appSlug="calendar" screens={screens} />)
  expect(
    within(screen.getByRole('list', { name: 'Open notes' })).getAllByRole('listitem'),
  ).toHaveLength(1)
})

it('only saves once something is written', () => {
  render(<FeedbackEntry appSlug="aligner" screens={screens} />)
  fireEvent.click(screen.getByRole('button', { name: 'Write a note' }))
  expect(screen.getByRole('combobox', { name: 'About' })).toHaveValue('')
  expect(screen.getByRole('button', { name: 'Save note' })).toBeDisabled()
})

it('links to every note on the hub', () => {
  render(<FeedbackEntry appSlug="aligner" screens={screens} />)
  expect(screen.getByRole('link', { name: 'See all feedback' })).toHaveAttribute(
    'href',
    '/feedback',
  )
})
