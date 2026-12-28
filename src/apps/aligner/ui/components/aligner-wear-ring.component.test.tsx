import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { AlignerWearRing } from './aligner-wear-ring.component'

it('shows the time worn against the daily goal', () => {
  render(<AlignerWearRing wornMinutes={20 * 60 + 30} goalHours={22} />)
  expect(screen.getByText('20h 30m')).toBeInTheDocument()
  expect(screen.getByText('of 22h goal')).toBeInTheDocument()
})

it('stops filling the ring once the goal is met', () => {
  const { container } = render(<AlignerWearRing wornMinutes={24 * 60} goalHours={22} />)
  const [, filled] = container.querySelectorAll('circle')
  const [length, circumference] = (filled?.getAttribute('stroke-dasharray') ?? '').split(' ')
  expect(Number(length)).toBeCloseTo(Number(circumference))
})
