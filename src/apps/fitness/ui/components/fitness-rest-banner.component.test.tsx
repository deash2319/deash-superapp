import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import type { RestTimer } from '../hooks/use-fitness-rest-timer.hook'
import { RestBanner } from './fitness-rest-banner.component'

const timer = (overrides: Partial<RestTimer> = {}): RestTimer => ({
  isRunning: true,
  remaining: 75,
  length: 90,
  start: vi.fn(),
  stop: vi.fn(),
  setLength: vi.fn(),
  leftIf: vi.fn(),
  ...overrides,
})

it('counts down for the exercise, with one-tap lengths and Skip', () => {
  const onLength = vi.fn()
  const onSkip = vi.fn()
  render(<RestBanner timer={timer()} exerciseName="Squat" onLength={onLength} onSkip={onSkip} />)
  const banner = screen.getByRole('timer', { name: 'Rest' })
  expect(banner).toHaveTextContent('1:15')
  expect(banner).toHaveTextContent('Rest · Squat')
  expect(screen.getByRole('button', { name: '1:30' })).toHaveAttribute('aria-pressed', 'true')
  expect(screen.getByRole('button', { name: '1:00' })).toHaveAttribute('aria-pressed', 'false')
  fireEvent.click(screen.getByRole('button', { name: '3:00' }))
  expect(onLength).toHaveBeenCalledWith(180)
  fireEvent.click(screen.getByRole('button', { name: 'Skip' }))
  expect(onSkip).toHaveBeenCalled()
})

it('hides when not resting', () => {
  const { container } = render(
    <RestBanner timer={timer({ isRunning: false })} onLength={() => {}} onSkip={() => {}} />,
  )
  expect(container).toBeEmptyDOMElement()
})

it('says when this phone has rest alerts off, with a way to Me', () => {
  render(<RestBanner timer={timer()} onLength={() => {}} onSkip={() => {}} alertsOff />)
  expect(screen.getByText(/Rest alerts are off on this phone/)).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Turn them on in Me' })).toHaveAttribute(
    'href',
    '/fitness/me',
  )
})

it('says nothing about alerts when they are on', () => {
  render(<RestBanner timer={timer()} onLength={() => {}} onSkip={() => {}} />)
  expect(screen.queryByText(/Rest alerts are off/)).not.toBeInTheDocument()
})
