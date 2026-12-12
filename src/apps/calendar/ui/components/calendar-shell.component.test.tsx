import { render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { CalendarShell } from './calendar-shell.component'

vi.mock('next/navigation', () => ({ usePathname: () => '/calendar/week' }))

it('leads to Settings from the header', async () => {
  render(<CalendarShell>view</CalendarShell>)
  expect(await screen.findByRole('link', { name: 'Settings', hidden: true })).toHaveAttribute(
    'href',
    '/calendar/settings',
  )
})

it('remembers the view seen last, for feedback written from Settings', async () => {
  render(<CalendarShell>view</CalendarShell>)
  await screen.findByRole('link', { name: 'Settings', hidden: true })
  expect(sessionStorage.getItem('feedback-last-screen:calendar')).toBe('/calendar/week')
})
