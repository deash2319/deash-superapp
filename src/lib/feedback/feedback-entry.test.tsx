import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, expect, it } from 'vitest'
import { FeedbackEntry } from './feedback-entry'
import { rememberScreen } from './feedback-screen'
import { getFeedbackStore } from './use-feedback.hook'

const screens = [
  { path: '/aligner', label: 'Today' },
  { path: '/aligner/photos', label: 'Photos' },
]

beforeEach(async () => {
  sessionStorage.clear()
  await getFeedbackStore().restart('empty')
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
    expect(getFeedbackStore().getSnapshot()).toMatchObject([
      {
        appSlug: 'aligner',
        screen: '/aligner/photos',
        kind: 'bug',
        body: 'Compare loses the second photo',
      },
    ]),
  )
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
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
