import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import type { RestTimer } from '../hooks/use-fitness-rest-timer.hook'
import { RestBanner } from './fitness-rest-banner.component'

const timer = (overrides: Partial<RestTimer> = {}): RestTimer => ({
  isRunning: true,
  remaining: 75,
  start: vi.fn(),
  stop: vi.fn(),
  addTime: vi.fn(),
  ...overrides,
})

it('counts down while resting and can add time or skip', () => {
  const rest = timer()
  render(<RestBanner timer={rest} />)
  expect(screen.getByRole('timer', { name: 'Rest' })).toHaveTextContent('1:15')
  fireEvent.click(screen.getByRole('button', { name: '+30 s' }))
  expect(rest.addTime).toHaveBeenCalledWith(30)
  fireEvent.click(screen.getByRole('button', { name: 'Skip' }))
  expect(rest.stop).toHaveBeenCalled()
})

it('hides when not resting', () => {
  const { container } = render(<RestBanner timer={timer({ isRunning: false })} />)
  expect(container).toBeEmptyDOMElement()
})
