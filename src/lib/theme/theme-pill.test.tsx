import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ThemePill } from './theme-pill'

const toastError = vi.hoisted(() => vi.fn())
vi.mock('@/lib/ui/toast', () => ({ toast: { error: toastError } }))

const phoneIsDark = (dark: boolean) =>
  vi.stubGlobal(
    'matchMedia',
    vi.fn(() => ({ matches: dark, addEventListener: vi.fn(), removeEventListener: vi.fn() })),
  )

afterEach(() => {
  vi.unstubAllGlobals()
  toastError.mockClear()
})

describe('ThemePill', () => {
  it('shows light, with sun and moon, when the person picked light', () => {
    render(<ThemePill choice="light" choose={vi.fn()} error={null} />)
    const pill = screen.getByRole('switch', { name: 'Dark mode' })
    expect(pill).not.toBeChecked()
    expect(pill.querySelectorAll('svg')).toHaveLength(2)
  })

  it('switches to dark with one tap', async () => {
    const choose = vi.fn()
    render(<ThemePill choice="light" choose={choose} error={null} />)
    await userEvent.click(screen.getByRole('switch'))
    expect(choose).toHaveBeenCalledWith('dark')
  })

  it('switches back to light from dark', async () => {
    const choose = vi.fn()
    render(<ThemePill choice="dark" choose={choose} error={null} />)
    expect(screen.getByRole('switch')).toBeChecked()
    await userEvent.click(screen.getByRole('switch'))
    expect(choose).toHaveBeenCalledWith('light')
  })

  it('follows a dark phone until the first tap, which picks light', async () => {
    phoneIsDark(true)
    const choose = vi.fn()
    render(<ThemePill choice="system" choose={choose} error={null} />)
    expect(screen.getByRole('switch')).toBeChecked()
    await userEvent.click(screen.getByRole('switch'))
    expect(choose).toHaveBeenCalledWith('light')
  })

  it('follows a light phone until the first tap, which picks dark', async () => {
    phoneIsDark(false)
    const choose = vi.fn()
    render(<ThemePill choice="system" choose={choose} error={null} />)
    expect(screen.getByRole('switch')).not.toBeChecked()
    await userEvent.click(screen.getByRole('switch'))
    expect(choose).toHaveBeenCalledWith('dark')
  })

  it('says when the choice could not be saved', () => {
    render(<ThemePill choice="dark" choose={vi.fn()} error="Saving didn't work." />)
    expect(toastError).toHaveBeenCalledWith("Saving didn't work.")
  })

  it('is a tap target of at least 44 pixels', () => {
    render(<ThemePill choice="light" choose={vi.fn()} error={null} />)
    expect(screen.getByRole('switch')).toHaveClass('min-h-11', 'min-w-11')
  })
})
