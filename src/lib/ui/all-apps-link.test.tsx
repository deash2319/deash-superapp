import { render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AllAppsLink, HubVisitMarker } from './all-apps-link'

const installed = (isInstalled: boolean) =>
  vi.stubGlobal('matchMedia', () => ({ matches: isInstalled }))
const link = () => screen.queryByRole('link', { name: 'All apps' })

describe('AllAppsLink', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    sessionStorage.clear()
  })

  it('shows in an ordinary browser tab, as a button fixed to the side', () => {
    installed(false)
    render(<AllAppsLink />)

    expect(link()).toHaveAttribute('href', '/')
    expect(link()).toHaveClass('fixed', 'left-0')
  })

  it('leaves wide screens to the shared sidebar', () => {
    installed(false)
    render(<AllAppsLink />)

    expect(link()).toHaveClass('lg:hidden')
  })

  it('is hidden in an app opened from its own icon', () => {
    installed(true)
    render(<AllAppsLink />)

    expect(link()).not.toBeInTheDocument()
  })

  it('shows in an installed window that came from the hub', () => {
    installed(true)
    render(<HubVisitMarker />)
    render(<AllAppsLink />)

    expect(link()).toBeInTheDocument()
  })
})
