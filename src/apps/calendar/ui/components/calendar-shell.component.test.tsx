import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { useCalendarStore } from '../hooks/use-calendar-store.hook'
import { CalendarShell } from './calendar-shell.component'

vi.mock('next/navigation', () => ({ usePathname: () => '/calendar' }))
vi.mock('@/lib/ui/toast', () => ({ toast: vi.fn() }))

const EventCount = () => {
  const { data } = useCalendarStore()
  return <output aria-label="events">{data.events.length}</output>
}

const renderShell = () =>
  render(
    <CalendarShell>
      <EventCount />
    </CalendarShell>,
  )

describe('CalendarShell', () => {
  it('frames every view with the title, badges, quick add and the bottom bar', async () => {
    const user = userEvent.setup()
    renderShell()
    // The sample data opens the new-events sheet, which hides the page behind it.
    await user.click(await screen.findByRole('button', { name: 'Acknowledge all' }))
    expect(screen.getByRole('heading', { name: "deash's cal!" })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Edit badge deon' })).toBeInTheDocument()
    expect(screen.getByLabelText('Add or cancel an event')).toBeInTheDocument()
    expect(screen.getByRole('navigation', { name: 'Calendar views' })).toBeInTheDocument()
  })

  it('starts on the sample data and can start empty or reset', async () => {
    const user = userEvent.setup()
    renderShell()
    await user.click(await screen.findByRole('button', { name: 'Acknowledge all' }))
    expect(Number(screen.getByLabelText('events').textContent)).toBeGreaterThan(0)

    await user.click(screen.getByRole('button', { name: 'Start empty' }))
    expect(await screen.findByLabelText('events')).toHaveTextContent('0')

    await user.click(screen.getByRole('button', { name: 'Reset' }))
    // The sample's new events open their sheet again once it has loaded.
    await user.click(await screen.findByRole('button', { name: 'Acknowledge all' }))
    expect(Number(screen.getByLabelText('events').textContent)).toBeGreaterThan(0)
  })

  it('leads to Settings from the header', async () => {
    const user = userEvent.setup()
    renderShell()
    await user.click(await screen.findByRole('button', { name: 'Acknowledge all' }))
    expect(screen.getByRole('link', { name: 'Settings' })).toHaveAttribute(
      'href',
      '/calendar/settings',
    )
  })

  it('remembers the view seen last, for feedback written from Settings', async () => {
    sessionStorage.clear()
    renderShell()
    await screen.findByRole('button', { name: 'Acknowledge all' })
    expect(sessionStorage.getItem('feedback-last-screen:calendar')).toBe('/calendar')
  })
})
