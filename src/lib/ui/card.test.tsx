import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Card } from './card'

describe('Card', () => {
  it('is a plain block marked as a card', () => {
    render(<Card>Hello</Card>)
    const card = screen.getByText('Hello')
    expect(card.tagName).toBe('DIV')
    expect(card).toHaveAttribute('data-surface', 'card')
    expect(card).toHaveClass('bg-card', 'rounded-lg')
  })

  it('draws the element asked for and passes its props on', () => {
    render(
      <Card as="section" aria-label="This week">
        Hello
      </Card>,
    )
    expect(screen.getByRole('region', { name: 'This week' })).toBeInTheDocument()
  })

  it("lets the caller's classes win", () => {
    render(<Card className="rounded-xl p-4">Hello</Card>)
    expect(screen.getByText('Hello')).toHaveClass('rounded-xl', 'p-4')
    expect(screen.getByText('Hello')).not.toHaveClass('rounded-lg')
  })

  it('marks a long list or table as dense', () => {
    render(<Card isDense>Hello</Card>)
    expect(screen.getByText('Hello')).toHaveAttribute('data-surface', 'dense')
  })
})
