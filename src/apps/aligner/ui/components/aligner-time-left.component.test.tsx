import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { AlignerTimeLeft } from './aligner-time-left.component'

it('shows the time out left today', () => {
  render(<AlignerTimeLeft minutes={84} />)
  expect(screen.getByText('1h 24m of time out left today')).toBeInTheDocument()
})

it('shows none left once it is used up exactly', () => {
  render(<AlignerTimeLeft minutes={0} />)
  expect(screen.getByText('0m of time out left today')).toBeInTheDocument()
})

it('shows how far over today’s time out it went', () => {
  render(<AlignerTimeLeft minutes={-12} />)
  expect(screen.getByText('12m over today’s time out')).toBeInTheDocument()
})

it('shows nothing when there is no time out to count', () => {
  const { container } = render(<AlignerTimeLeft minutes={null} />)
  expect(container).toBeEmptyDOMElement()
})
