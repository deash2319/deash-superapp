import { render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AppFrame } from './app-frame'

const hub = vi.hoisted(() => ({ getHubContext: vi.fn() }))
const server = vi.hoisted(() => ({ connection: vi.fn(async () => {}) }))
vi.mock('next/server', () => server)
vi.mock('@/lib/hub-context/hub-context.queries', () => hub)

// The real AppTheme loads and saves through server actions; here it only shows what it was given.
vi.mock('./app-theme', () => ({
  AppTheme: ({
    slug,
    pill,
    savedChoices,
    children,
  }: {
    slug: string
    pill?: string
    savedChoices?: Record<string, string>
    children: ReactNode
  }) => (
    <div
      data-testid="theme"
      data-slug={slug}
      data-pill={String(pill)}
      data-saved={JSON.stringify(savedChoices) ?? 'none'}
    >
      {children}
    </div>
  ),
}))

const context = {
  userId: 'me',
  householdId: 'h1',
  members: [{ id: 'me', name: 'Deon', colour: null, isYou: true }],
  themes: { aligner: 'dark' as const },
  accents: {},
}

const frame = async (load: () => Promise<string | null>) =>
  render(
    await AppFrame({
      slug: 'aligner',
      load,
      children: (initial: string | null) => <p>{initial ?? 'no start data'}</p>,
    }),
  )

beforeEach(() => {
  hub.getHubContext.mockResolvedValue(context)
  vi.spyOn(console, 'error').mockImplementation(() => {})
})
afterEach(() => vi.restoreAllMocks())

describe('AppFrame', () => {
  it('passes the loaded data and the saved theme choices down', async () => {
    await frame(async () => 'today')
    expect(screen.getByText('today')).toBeInTheDocument()
    expect(screen.getByTestId('theme')).toHaveAttribute('data-slug', 'aligner')
    expect(screen.getByTestId('theme')).toHaveAttribute('data-saved', '{"aligner":"dark"}')
  })

  it('waits for the request before loading, so a build never runs the loader', async () => {
    const order: string[] = []
    server.connection.mockImplementationOnce(async () => {
      order.push('request')
    })
    await frame(async () => {
      order.push('load')
      return 'today'
    })
    expect(order).toEqual(['request', 'load'])
  })

  it('passes where the theme pill goes', async () => {
    render(
      await AppFrame({
        slug: 'calendar',
        pill: 'inline',
        load: async () => 'today',
        children: (initial: string | null) => <p>{initial}</p>,
      }),
    )
    expect(screen.getByTestId('theme')).toHaveAttribute('data-pill', 'inline')
  })

  it('says no choice is saved when the hub context has none', async () => {
    hub.getHubContext.mockResolvedValue({ ...context, themes: {}, accents: {} })
    await frame(async () => 'today')
    expect(screen.getByTestId('theme')).toHaveAttribute('data-saved', '{}')
  })

  it('leaves the theme to the browser when there is no hub context', async () => {
    hub.getHubContext.mockResolvedValue(null)
    await frame(async () => 'today')
    expect(screen.getByTestId('theme')).toHaveAttribute('data-saved', 'none')
  })

  it('passes null when the loader returns null', async () => {
    await frame(async () => null)
    expect(screen.getByText('no start data')).toBeInTheDocument()
  })

  it('passes null and logs when the loader throws', async () => {
    await frame(async () => {
      throw new Error('Supabase is down')
    })
    expect(screen.getByText('no start data')).toBeInTheDocument()
    expect(console.error).toHaveBeenCalled()
  })

  it('starts the hub read and the app read together', async () => {
    const order: string[] = []
    hub.getHubContext.mockImplementation(async () => {
      order.push('hub')
      return context
    })
    await frame(async () => {
      order.push('app')
      return 'today'
    })
    expect(order).toEqual(['hub', 'app'])
  })
})
