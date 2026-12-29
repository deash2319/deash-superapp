import { render, screen } from '@testing-library/react'
import { HouseIcon, UsersIcon } from 'lucide-react'
import { usePathname } from 'next/navigation'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AppTabBar } from './app-tab-bar'

vi.mock('next/navigation', () => ({ usePathname: vi.fn() }))

const TABS = [
  { href: '/demo', label: 'Today', Icon: HouseIcon },
  { href: '/demo/people', label: 'People', Icon: UsersIcon },
]

const tab = (name: string) => screen.getByRole('link', { name })

describe('AppTabBar', () => {
  beforeEach(() => vi.mocked(usePathname).mockReturnValue('/demo'))

  it('links to every screen under the app’s name', () => {
    render(<AppTabBar label="Demo" tabs={TABS} />)
    expect(screen.getByRole('navigation', { name: 'Demo' })).toBeInTheDocument()
    expect(tab('People')).toHaveAttribute('href', '/demo/people')
  })

  it('marks the home tab only on its own address', () => {
    render(<AppTabBar label="Demo" tabs={TABS} />)
    expect(tab('Today')).toHaveAttribute('aria-current', 'page')
    expect(tab('People')).not.toHaveAttribute('aria-current')
  })

  it('keeps a tab marked on the screens under it', () => {
    vi.mocked(usePathname).mockReturnValue('/demo/people/7')
    render(<AppTabBar label="Demo" tabs={TABS} />)
    expect(tab('People')).toHaveAttribute('aria-current', 'page')
    expect(tab('Today')).not.toHaveAttribute('aria-current')
  })

  it('marks no tab before the address is known', () => {
    vi.mocked(usePathname).mockReturnValue(null as never)
    render(<AppTabBar label="Demo" tabs={TABS} />)
    expect(screen.queryByRole('link', { current: 'page' })).not.toBeInTheDocument()
  })

  it('uses smaller words when there are many tabs', () => {
    const many = Array.from({ length: 6 }, (_, index) => ({
      href: `/demo/${index}`,
      label: `Tab ${index}`,
      Icon: HouseIcon,
    }))
    render(<AppTabBar label="Demo" tabs={many} />)
    expect(tab('Tab 1')).toHaveClass('text-[11px]')
  })
})
