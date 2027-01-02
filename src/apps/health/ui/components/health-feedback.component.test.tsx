import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it, vi } from 'vitest'
import { rememberScreen } from '@/lib/feedback/feedback-screen'
import { getFeedbackStore, startSampleFeedback } from '@/lib/feedback/use-feedback.hook'
import { HealthFeedback } from './health-feedback.component'

const pages = [
  { href: '/health', label: 'This week' },
  { href: '/health/history', label: 'History' },
]

vi.mock('@/lib/ui/toast', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }))

beforeEach(async () => {
  sessionStorage.clear()
  await startSampleFeedback('empty').ready()
})

it('opens Feedback on the right, with one heading', async () => {
  const user = userEvent.setup()
  render(<HealthFeedback pages={pages} />)
  await user.click(screen.getByRole('button', { name: 'Feedback' }))
  const panel = screen.getByRole('dialog', { name: 'Feedback' })
  expect(panel).toHaveAttribute('data-placement', 'right')
  expect(within(panel).getAllByRole('heading', { name: 'Feedback' })).toHaveLength(1)
  expect(await within(panel).findByText('Nothing open')).toBeInTheDocument()
})

it('files a note against the Health page being looked at', async () => {
  const user = userEvent.setup()
  rememberScreen('health', '/health/history/training')
  render(<HealthFeedback pages={pages} />)
  await user.click(screen.getByRole('button', { name: 'Feedback' }))
  await user.click(screen.getByRole('button', { name: 'Write a note' }))
  expect(screen.getByRole('combobox', { name: 'About' })).toHaveValue('/health/history')
  await user.type(screen.getByRole('textbox', { name: 'Note' }), 'Show sleep too')
  await user.click(screen.getByRole('button', { name: 'Save note' }))
  await waitFor(() =>
    expect(getFeedbackStore('health').getSnapshot().notes).toMatchObject([
      { appSlug: 'health', screen: '/health/history', kind: 'idea', body: 'Show sleep too' },
    ]),
  )
  expect(screen.getByRole('button', { name: /^Idea: ?Show sleep too/ })).toBeInTheDocument()
})
