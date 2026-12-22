import { render, screen, within } from '@testing-library/react'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { startSampleFeedback } from '@/lib/feedback/use-feedback.hook'
import { stubDesktopWindow } from '../../../../../test/desktop-window'
import { WeddingSettingsScreen } from '../screens/wedding-settings.screen'
import { WeddingStore } from './wedding-store.component'

vi.mock('@/lib/ui/toast', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }))

beforeAll(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2030, 0, 15, 9))
})
afterAll(() => vi.useRealTimers())
beforeEach(async () => {
  sessionStorage.clear()
  stubDesktopWindow()
  await startSampleFeedback('empty').ready()
})
afterEach(() => vi.unstubAllGlobals())

it('puts the planner form beside Feedback and the sample data', async () => {
  render(
    <WeddingStore start="sample">
      <WeddingSettingsScreen />
    </WeddingStore>,
  )
  await screen.findByRole('heading', { level: 1, name: 'Settings' })
  expect(screen.getByRole('main')).toHaveAttribute('data-desktop')
  const planner = screen.getByRole('region', { name: 'Planner' })
  expect(planner).toContainElement(screen.getByRole('form', { name: 'Our wedding' }))
  expect(screen.getByRole('heading', { name: 'Sample data' })).toBeInTheDocument()
  const feedback = screen.getByRole('region', { name: 'Feedback' })
  expect(within(feedback).getByRole('button', { name: 'Write a note' })).toBeInTheDocument()
})
