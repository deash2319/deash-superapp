import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { BottomBar } from './bottom-bar'

describe('BottomBar', () => {
  it('sits beside the sidebar and is marked for a style to float', () => {
    render(<BottomBar>Actions</BottomBar>)
    const bar = screen.getByText('Actions')
    expect(bar).toHaveClass('fixed', 'left-(--sidebar-room,0px)')
    expect(bar).toHaveAttribute('data-bottom-bar')
  })

  it('draws the element asked for', () => {
    render(
      <BottomBar as="nav" aria-label="Money">
        Tabs
      </BottomBar>,
    )
    expect(screen.getByRole('navigation', { name: 'Money' })).toBeInTheDocument()
  })
})
