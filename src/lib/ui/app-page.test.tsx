import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { AppPage } from './app-page'

describe('AppPage', () => {
  it('holds the screen and the way back to Our Hub', () => {
    render(<AppPage>Hello</AppPage>)
    expect(screen.getByText('Hello')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'All apps' })).toHaveAttribute('href', '/')
  })

  it("lets an app's own padding win", () => {
    render(<AppPage className="px-5">Hello</AppPage>)
    expect(screen.getByText('Hello')).toHaveClass('px-5')
    expect(screen.getByText('Hello')).not.toHaveClass('px-6')
  })

  it('asks for a sheet of glass behind it only when told to', () => {
    const { rerender } = render(<AppPage>Hello</AppPage>)
    expect(screen.getByText('Hello')).not.toHaveAttribute('data-glass-panel')
    rerender(<AppPage isPanel>Hello</AppPage>)
    expect(screen.getByText('Hello')).toHaveAttribute('data-glass-panel', 'page')
  })
})
