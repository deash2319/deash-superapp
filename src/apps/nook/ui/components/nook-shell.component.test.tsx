import { render, screen, waitFor } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { supabaseEnv } from '@/lib/supabase/env'
import { getNookOverviewAction } from '../../server/nook.actions'
import { createMockNookContainer } from '../../server/nook.container'
import { NookShell } from './nook-shell.component'

const navigation = vi.hoisted(() => ({ pathname: '/nook' }))
vi.mock('next/navigation', () => ({ usePathname: () => navigation.pathname }))
vi.mock('@/lib/supabase/env', () => ({ supabaseEnv: vi.fn(() => null) }))
vi.mock('../../server/nook.actions', async (importOriginal) =>
  Object.fromEntries(
    Object.keys(await importOriginal<typeof import('../../server/nook.actions')>()).map((name) => [
      name,
      vi.fn(),
    ]),
  ),
)

beforeEach(() => {
  navigation.pathname = '/nook'
  sessionStorage.clear()
  vi.mocked(supabaseEnv).mockReturnValue(null)
  vi.mocked(getNookOverviewAction).mockReset()
})

const open = (initial?: Parameters<typeof NookShell>[0]['initial']) =>
  render(
    <NookShell initial={initial}>
      <p>Screen</p>
    </NookShell>,
  )

it('has a bar with the other person’s name on a tab', async () => {
  navigation.pathname = '/nook/theirs'
  open()
  const bar = await screen.findByRole('navigation', { name: 'Nook' })
  expect(bar).toHaveTextContent('LibraryStatsSam')
  expect(screen.getByRole('link', { name: 'Sam' })).toHaveAttribute('aria-current', 'page')
})

it('wears the book being read: yours, and theirs on their pages', async () => {
  const { unmount } = open()
  const look = async () => {
    const page = await screen.findByText('Screen')
    return page.closest<HTMLElement>('[style]')?.style.getPropertyValue('--nook-cover')
  }
  expect(await look()).toBe('#0f5a5e')
  unmount()
  navigation.pathname = '/nook/theirs'
  open()
  expect(await look()).toBe('#22262e')
})

it('opens on what the server read, and remembers the screen for feedback', async () => {
  vi.mocked(supabaseEnv).mockReturnValue({ url: 'https://x.supabase.co', key: 'k' } as never)
  open(await createMockNookContainer('sample', new Date()).getOverview())
  expect(screen.getByText('Screen')).toBeInTheDocument()
  await waitFor(() => expect(sessionStorage.getItem('feedback-last-screen:nook')).toBe('/nook'))
  expect(getNookOverviewAction).not.toHaveBeenCalled()
})
