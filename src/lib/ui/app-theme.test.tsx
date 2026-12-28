import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { ThemeServer } from '@/lib/theme/use-theme-choice.hook'
import { AppTheme, AppThemePill } from './app-theme'

const server = (): ThemeServer => ({
  load: vi.fn(async () => ({ ok: true as const, value: null })),
  save: vi.fn(async () => ({ ok: true as const, value: null })),
})

afterEach(() => {
  localStorage.clear()
  document.documentElement.removeAttribute('data-theme')
})

describe('AppTheme', () => {
  it('puts the sun and moon pill in the top right corner of the app', () => {
    render(
      <AppTheme slug="aligner" themeServer={server()}>
        <p>Body</p>
      </AppTheme>,
    )
    const pill = screen.getByRole('switch', { name: 'Dark mode' })
    expect(pill).toHaveClass('absolute', 'top-1', 'right-2')
    expect(pill.closest('[data-app]')).toHaveAttribute('data-pill', 'corner')
  })

  it('switches this app to dark from the pill and saves it', async () => {
    const fake = server()
    render(
      <AppTheme slug="aligner" themeServer={fake}>
        <p>Body</p>
      </AppTheme>,
    )
    await userEvent.click(screen.getByRole('switch', { name: 'Dark mode' }))
    expect(document.documentElement).toHaveAttribute('data-theme', 'dark')
    expect(localStorage.getItem('theme:aligner')).toBe('dark')
    expect(fake.save).toHaveBeenCalledWith('aligner', 'dark')
  })

  it('uses the choice read on the server without loading it again', async () => {
    const fake = server()
    render(
      <AppTheme slug="aligner" themeServer={fake} initialChoice="dark">
        <p>Body</p>
      </AppTheme>,
    )
    expect(await screen.findByRole('switch', { name: 'Dark mode' })).toBeChecked()
    expect(fake.load).not.toHaveBeenCalled()
  })

  it('leaves the pill to an app that puts it in its own header', () => {
    render(
      <AppTheme slug="calendar" pill="inline" themeServer={server()}>
        <header>
          <AppThemePill />
        </header>
      </AppTheme>,
    )
    const pill = screen.getByRole('switch', { name: 'Dark mode' })
    expect(pill.closest('header')).not.toBeNull()
    expect(pill).not.toHaveClass('absolute')
    expect(pill.closest('[data-app]')).toHaveAttribute('data-pill', 'inline')
  })

  it('shows no pill outside an app', () => {
    const { container } = render(<AppThemePill />)
    expect(container).toBeEmptyDOMElement()
  })
})
