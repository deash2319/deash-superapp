import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { GlassPanel } from './glass-panel'

describe('GlassPanel', () => {
  it('only marks the rows, and adds no look of its own', () => {
    render(
      <GlassPanel as="section" aria-label="Past workouts">
        Rows
      </GlassPanel>,
    )
    const panel = screen.getByRole('region', { name: 'Past workouts' })
    expect(panel).toHaveAttribute('data-glass-panel', 'block')
    expect(panel).not.toHaveAttribute('class')
  })

  it('fits an outline that is already there', () => {
    render(<GlassPanel isFramed>Rows</GlassPanel>)
    expect(screen.getByText('Rows')).toHaveAttribute('data-glass-panel', 'frame')
  })
})
