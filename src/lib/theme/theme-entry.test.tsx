import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AppTheme } from '@/lib/ui/app-theme'
import { ThemeEntry } from './theme-entry'
import type { ThemeServer } from './use-theme-choice.hook'

const server = (saveOk = true): ThemeServer => ({
  load: vi.fn(async () => ({ ok: true as const, value: null })),
  save: vi.fn(async () =>
    saveOk
      ? { ok: true as const, value: null }
      : { ok: false as const, error: 'signed-out' as const },
  ),
})

const renderEntry = (fake = server()) =>
  render(
    <AppTheme slug="aligner" themeServer={fake}>
      <ThemeEntry />
    </AppTheme>,
  )

afterEach(() => {
  localStorage.clear()
  document.documentElement.removeAttribute('data-theme')
})

describe('ThemeEntry', () => {
  it('offers match phone, light and dark, with match phone picked to start', () => {
    renderEntry()
    expect(screen.getByRole('heading', { name: 'Appearance' })).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: 'Match phone' })).toBeChecked()
    expect(screen.getByRole('radio', { name: 'Light' })).not.toBeChecked()
    expect(screen.getByRole('radio', { name: 'Dark' })).not.toBeChecked()
  })

  it('switches the app to light with one tap and saves it', async () => {
    const fake = server()
    renderEntry(fake)
    await userEvent.click(screen.getByRole('radio', { name: 'Light' }))
    expect(screen.getByRole('radio', { name: 'Light' })).toBeChecked()
    expect(document.documentElement).toHaveAttribute('data-theme', 'light')
    expect(fake.save).toHaveBeenCalledWith('aligner', 'light')
  })

  it('goes back to following the phone', async () => {
    localStorage.setItem('theme:aligner', 'dark')
    renderEntry()
    await userEvent.click(screen.getByRole('radio', { name: 'Match phone' }))
    expect(document.documentElement).not.toHaveAttribute('data-theme')
  })

  it('says when the choice could not be saved', async () => {
    renderEntry(server(false))
    await userEvent.click(screen.getByRole('radio', { name: 'Dark' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(/didn't work/)
  })

  it('shows nothing outside an app', () => {
    const { container } = render(<ThemeEntry />)
    expect(container).toBeEmptyDOMElement()
  })
})
