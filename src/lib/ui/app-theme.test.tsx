import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { storeLook } from '@/lib/hub-prefs/hub-look-browser'
import { DEFAULT_LOOK } from '@/lib/hub-prefs/hub-prefs.entity'
import { resetHubLook } from '@/lib/hub-prefs/use-hub-look.hook'
import type { ThemeServer } from '@/lib/theme/use-theme-choice.hook'
import { stubDesktopWindow } from '../../../test/desktop-window'
import { AppTheme, AppThemePill, BesideThemePill } from './app-theme'

const server = (): ThemeServer => ({
  load: vi.fn(async () => ({ ok: true as const, value: null })),
  save: vi.fn(async () => ({ ok: true as const, value: null })),
})

afterEach(() => {
  vi.unstubAllGlobals()
  localStorage.clear()
  resetHubLook()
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
      <AppTheme slug="aligner" themeServer={fake} savedChoices={{ aligner: 'dark' }}>
        <p>Body</p>
      </AppTheme>,
    )
    expect(await screen.findByRole('switch', { name: 'Dark mode' })).toBeChecked()
    expect(fake.load).not.toHaveBeenCalled()
  })

  it('switches the hub and every app together while Glass is on', async () => {
    stubDesktopWindow()
    storeLook(localStorage, { ...DEFAULT_LOOK, laptopStyle: 'glass' })
    localStorage.setItem('theme:aligner', 'light')
    const fake = server()
    render(
      <AppTheme
        slug="aligner"
        themeServer={fake}
        savedChoices={{ aligner: 'light', shell: 'light' }}
      >
        <p>Body</p>
      </AppTheme>,
    )
    await userEvent.click(screen.getByRole('switch', { name: 'Dark mode' }))
    expect(document.documentElement).toHaveAttribute('data-theme', 'dark')
    expect(fake.save).toHaveBeenCalledWith('shell', 'dark')
    expect(localStorage.getItem('theme:aligner')).toBe('light')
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

  it('puts a control of the frame just before the pill', () => {
    render(
      <AppTheme slug="calendar" pill="inline" themeServer={server()}>
        <BesideThemePill control={<button type="button">Feedback</button>}>
          <AppThemePill className="ml-2" />
        </BesideThemePill>
      </AppTheme>,
    )
    const control = screen.getByRole('button', { name: 'Feedback' })
    expect(control.nextElementSibling).toBe(screen.getByRole('switch', { name: 'Dark mode' }))
    expect(control.parentElement).toHaveClass('ml-2')
  })

  it('covers what scrolls up behind the clock with the colour of the page', () => {
    const { container } = render(
      <AppTheme slug="aligner" themeServer={server()}>
        <p>Body</p>
      </AppTheme>,
    )
    expect(container.querySelector('[data-top-cover]')).toHaveClass(
      'fixed',
      'top-0',
      'bg-background',
      'h-[env(safe-area-inset-top)]',
    )
  })

  it('shows no pill outside an app', () => {
    const { container } = render(<AppThemePill />)
    expect(container).toBeEmptyDOMElement()
  })
})
