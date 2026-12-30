import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { ThemeServer } from '@/lib/theme/use-theme-choice.hook'
import { AppTheme } from '@/lib/ui/app-theme'
import { saveTimeZoneAction } from '../../server/calendar-data.actions'
import { createLiveCalendarBackend } from '../../server/calendar-live.backend'
import {
  createCalendarMocks,
  createEmptyCalendar,
  createMockCalendarContainer,
} from '../../server/calendar.container'
import { useCalendarStore } from '../hooks/use-calendar-store.hook'
import { CalendarShell } from './calendar-shell.component'

vi.mock('next/navigation', () => ({ usePathname: () => '/calendar' }))
vi.mock('@/lib/ui/toast', () => ({ toast: vi.fn() }))
// Live mode talks to the server; here it gets an empty calendar held in memory instead.
vi.mock('../../server/calendar-live.backend', async () => {
  const { createMockCalendarContainer } = await import('../../server/calendar.container')
  return {
    createLiveCalendarBackend: vi.fn(() => createMockCalendarContainer('empty', new Date())),
    browserTimeZone: () => 'Europe/London',
  }
})
vi.mock('../../server/calendar-data.actions', () => ({
  saveTimeZoneAction: vi.fn(async () => ({ ok: true, value: null })),
}))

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
  it('saves to the database when live, with no sample controls', async () => {
    render(
      <CalendarShell isLive>
        <EventCount />
      </CalendarShell>,
    )
    expect(await screen.findByLabelText('events')).toHaveTextContent('0')
    expect(createLiveCalendarBackend).toHaveBeenCalledOnce()
    // The save follows the first paint, so on a slow machine it can come a moment later.
    await waitFor(() => expect(saveTimeZoneAction).toHaveBeenCalledWith('Europe/London'))
    expect(screen.queryByRole('button', { name: 'Start empty' })).not.toBeInTheDocument()
  })

  it('shows the calendar the server read straight away, without loading it again', async () => {
    const start = {
      userId: 'u1',
      badges: [{ id: 'b1', memberId: 'u1', name: 'deon', colour: '#5B5FEF', position: 0 }],
      events: [],
      seenEventIds: [],
    }
    const backend = createMockCalendarContainer('empty', new Date())
    const load = vi.spyOn(backend, 'load')
    vi.mocked(createLiveCalendarBackend).mockReturnValueOnce(backend)
    render(
      <CalendarShell isLive initial={start}>
        <EventCount />
      </CalendarShell>,
    )
    expect(await screen.findByLabelText('events')).toHaveTextContent('0')
    expect(load).not.toHaveBeenCalled()
  })

  it('reads again every 3 minutes, without opening the new-events sheet over someone’s work', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    try {
      const start = createEmptyCalendar()
      const latest = createCalendarMocks(new Date())
      const backend = createMockCalendarContainer('empty', new Date())
      const load = vi.spyOn(backend, 'load').mockResolvedValue({ ok: true, value: latest })
      vi.mocked(createLiveCalendarBackend).mockReturnValueOnce(backend)
      render(
        <CalendarShell isLive initial={start}>
          <EventCount />
        </CalendarShell>,
      )
      fireEvent.change(await screen.findByLabelText('Add or cancel an event'), {
        target: { value: 'dinner fri' },
      })
      await act(() => vi.advanceTimersByTimeAsync(180_000))
      expect(load).toHaveBeenCalledOnce()
      expect(screen.getByLabelText('events')).toHaveTextContent(String(latest.events.length))
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
      expect(screen.getByLabelText('Add or cancel an event')).toHaveValue('dinner fri')
    } finally {
      vi.useRealTimers()
    }
  })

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
    // The tracker writes in an effect, which can run just after the screen shows.
    await waitFor(() =>
      expect(sessionStorage.getItem('feedback-last-screen:calendar')).toBe('/calendar'),
    )
  })
})

it('puts the sun and moon pill in the header row, before the badges and Settings', async () => {
  const themeServer: ThemeServer = {
    load: vi.fn(async () => ({ ok: true as const, value: null })),
    save: vi.fn(async () => ({ ok: true as const, value: null })),
  }
  render(
    <AppTheme slug="calendar" pill="inline" themeServer={themeServer}>
      <CalendarShell>
        <EventCount />
      </CalendarShell>
    </AppTheme>,
  )
  await screen.findByLabelText('events')
  // The sample opens the "new since you were last here" sheet, which hides the page behind it.
  const pill = screen.getByRole('switch', { name: 'Dark mode', hidden: true })
  const header = pill.closest('header')
  expect(header).toHaveTextContent("deash's cal!")
  const settings = screen.getByRole('link', { name: 'Settings', hidden: true })
  expect(pill.compareDocumentPosition(settings) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  expect(screen.getAllByRole('switch', { name: 'Dark mode', hidden: true })).toHaveLength(1)
})
