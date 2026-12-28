import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { HubWidgetCard } from './hub-widget-card'

describe('HubWidgetCard', () => {
  it('shows its heading, action and content', () => {
    render(
      <HubWidgetCard title="Calories" action={<button type="button">Show Sam</button>}>
        640 left
      </HubWidgetCard>,
    )
    expect(screen.getByRole('heading', { name: 'Calories' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Show Sam' })).toBeInTheDocument()
    expect(screen.getByText('640 left')).toBeInTheDocument()
  })

  it('is one link when it has somewhere to go', () => {
    render(
      <HubWidgetCard title="Calories left" href="/macros">
        640
      </HubWidgetCard>,
    )
    expect(screen.getByRole('link', { name: /Calories left/ })).toHaveAttribute('href', '/macros')
  })

  it('takes the hero colours only when asked', () => {
    const { container, rerender } = render(<HubWidgetCard isHero>Next</HubWidgetCard>)
    expect(container.firstChild).toHaveClass('hub-surface-hero')
    rerender(<HubWidgetCard>Next</HubWidgetCard>)
    expect(container.firstChild).not.toHaveClass('hub-surface-hero')
  })
})
