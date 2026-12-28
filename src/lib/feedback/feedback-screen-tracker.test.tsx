import { render } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { lastScreen } from './feedback-screen'
import { FeedbackScreenTracker } from './feedback-screen-tracker'

const path = vi.hoisted(() => ({ current: '/aligner/photos' }))
vi.mock('next/navigation', () => ({ usePathname: () => path.current }))

beforeEach(() => sessionStorage.clear())

it('remembers each screen the app shows', () => {
  const { rerender } = render(<FeedbackScreenTracker appSlug="aligner" />)
  expect(lastScreen('aligner')).toBe('/aligner/photos')

  path.current = '/aligner/progress'
  rerender(<FeedbackScreenTracker appSlug="aligner" />)
  expect(lastScreen('aligner')).toBe('/aligner/progress')
})

it('keeps the screen before Settings when Settings opens', () => {
  path.current = '/aligner/photos'
  const { rerender } = render(<FeedbackScreenTracker appSlug="aligner" />)
  path.current = '/aligner/settings'
  rerender(<FeedbackScreenTracker appSlug="aligner" />)
  expect(lastScreen('aligner')).toBe('/aligner/photos')
})

it('renders nothing', () => {
  const { container } = render(<FeedbackScreenTracker appSlug="aligner" />)
  expect(container).toBeEmptyDOMElement()
})
