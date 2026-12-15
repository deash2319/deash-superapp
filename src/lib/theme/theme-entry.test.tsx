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
    <AppTheme slug="aligner" pill="inline" themeServer={fake}>
      <ThemeEntry />
    </AppTheme>,
  )

const phoneIsDark = (dark: boolean) =>
  vi.stubGlobal(
    'matchMedia',
    vi.fn(() => ({ matches: dark, addEventListener: vi.fn(), removeEventListener: vi.fn() })),
  )

afterEach(() => {
  localStorage.clear()
  document.documentElement.removeAttribute('data-theme')
  vi.unstubAllGlobals()
})

describe('ThemeEntry', () => {
  it('follows the phone to start', () => {
    renderEntry()
    expect(screen.getByRole('heading', { name: 'Appearance' })).toBeInTheDocument()
    expect(screen.getByRole('switch', { name: 'Follow my phone' })).toBeChecked()
  })

  it('shows the switch off once the pill picked light or dark', () => {
    localStorage.setItem('theme:aligner', 'dark')
    renderEntry()
    expect(screen.getByRole('switch', { name: 'Follow my phone' })).not.toBeChecked()
  })

  it('goes back to following the phone, and saves it', async () => {
    localStorage.setItem('theme:aligner', 'dark')
    const fake = server()
    renderEntry(fake)
    await userEvent.click(screen.getByRole('switch', { name: 'Follow my phone' }))
    expect(screen.getByRole('switch', { name: 'Follow my phone' })).toBeChecked()
    expect(document.documentElement).not.toHaveAttribute('data-theme')
    expect(fake.save).toHaveBeenCalledWith('aligner', 'system')
  })

  it('keeps what is on screen when switched off on a dark phone', async () => {
    phoneIsDark(true)
    const fake = server()
    renderEntry(fake)
    await userEvent.click(screen.getByRole('switch', { name: 'Follow my phone' }))
    expect(document.documentElement).toHaveAttribute('data-theme', 'dark')
    expect(fake.save).toHaveBeenCalledWith('aligner', 'dark')
  })

  it('keeps what is on screen when switched off on a light phone', async () => {
    phoneIsDark(false)
    const fake = server()
    renderEntry(fake)
    await userEvent.click(screen.getByRole('switch', { name: 'Follow my phone' }))
    expect(document.documentElement).toHaveAttribute('data-theme', 'light')
    expect(fake.save).toHaveBeenCalledWith('aligner', 'light')
  })

  it('says when the choice could not be saved', async () => {
    localStorage.setItem('theme:aligner', 'dark')
    renderEntry(server(false))
    await userEvent.click(screen.getByRole('switch', { name: 'Follow my phone' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(/didn't work/)
  })

  it('shows nothing outside an app', () => {
    const { container } = render(<ThemeEntry />)
    expect(container).toBeEmptyDOMElement()
  })
})
