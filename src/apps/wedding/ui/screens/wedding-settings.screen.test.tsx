import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it } from 'vitest'
import { rememberScreen } from '@/lib/feedback/feedback-screen'
import { getFeedbackStore, startSampleFeedback } from '@/lib/feedback/use-feedback.hook'
import { WeddingSettingsScreen } from './wedding-settings.screen'

beforeEach(async () => {
  sessionStorage.clear()
  await startSampleFeedback('empty').ready()
})

it('files a feedback note against the screen seen before Settings', async () => {
  const user = userEvent.setup()
  rememberScreen('wedding', '/wedding/seating')
  render(<WeddingSettingsScreen />)
  expect(screen.getByRole('heading', { level: 1, name: 'Settings' })).toBeInTheDocument()
  const feedback = screen.getByRole('region', { name: 'Feedback' })
  await user.click(within(feedback).getByRole('button', { name: 'Write a note' }))
  expect(screen.getByRole('combobox', { name: 'About' })).toHaveValue('/wedding/seating')
  await user.type(screen.getByRole('textbox', { name: 'Note' }), 'Let me drag guests')
  await user.click(screen.getByRole('button', { name: 'Save note' }))
  await waitFor(() =>
    expect(getFeedbackStore().getSnapshot().notes).toMatchObject([
      { appSlug: 'wedding', screen: '/wedding/seating', body: 'Let me drag guests' },
    ]),
  )
})
