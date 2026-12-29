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
})
