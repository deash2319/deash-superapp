import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { stubDesktopWindow } from '../../../../../test/desktop-window'
import type { ThemeServer } from '@/lib/theme/use-theme-choice.hook'
import { AppTheme } from '@/lib/ui/app-theme'
import { DEFAULT_VIEW_SETTINGS } from '../../domain/calendar-view-settings.entity'
import type { LaptopLayout } from '../../domain/calendar.constants'
import { saveTimeZoneAction } from '../../server/calendar-data.actions'
import { createLiveCalendarBackend } from '../../server/calendar-live.backend'
import {
  createCalendarMocks,
  createEmptyCalendar,
  createMockCalendarContainer,
} from '../../server/calendar.container'
import { useCalendarStore } from '../hooks/use-calendar-store.hook'
import { CalendarListScreen } from '../screens/calendar-list.screen'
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
      viewSettings: DEFAULT_VIEW_SETTINGS,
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
    expect(screen.getByRole('button', { name: 'deon', pressed: true })).toBeInTheDocument()
    expect(screen.getByLabelText('Add or cancel an event')).toBeInTheDocument()
    expect(screen.getByRole('navigation', { name: 'Calendar views' })).toBeInTheDocument()
  })

  it('hides the events of a badge that is turned off, and brings it back for something new', async () => {
    const user = userEvent.setup()
    renderShell()
    await user.click(await screen.findByRole('button', { name: 'Acknowledge all' }))
    await user.click(screen.getByRole('button', { name: 'deon' }))
    expect(screen.getByText(/^Showing ash and us/)).toBeInTheDocument()
    await user.type(screen.getByLabelText('Add or cancel an event'), 'swim fri 7am')
    await user.click(screen.getByRole('radio', { name: 'add to deon' }))
    await user.click(screen.getByRole('button', { name: 'Add' }))
    expect(screen.queryByText(/^Showing/)).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'deon', pressed: true })).toBeInTheDocument()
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

describe('CalendarShell on a laptop', () => {
  afterEach(() => vi.unstubAllGlobals())

  const renderLive = (laptopLayout: LaptopLayout = 'wide') => {
    const start = createCalendarMocks(new Date())
    const initial = {
      ...start,
      seenEventIds: start.events.map((event) => event.id),
      viewSettings: { ...start.viewSettings, laptopLayout },
    }
    return render(
      <CalendarShell isLive initial={initial}>
        <CalendarListScreen />
      </CalendarShell>,
    )
  }

  it('takes the whole window, with no bottom bar', async () => {
    stubDesktopWindow()
    renderLive()
    expect(await screen.findByRole('main')).toHaveAttribute('data-desktop')
    // The one switch is the view's own.
    expect(screen.getAllByRole('navigation', { name: 'Calendar views' })).toHaveLength(1)
    expect(document.querySelector('[data-bottom-bar]')).toBeNull()
  })

  it('keeps the phone’s screens for someone who asked for them', async () => {
    stubDesktopWindow()
    renderLive('phone')
    expect(await screen.findByRole('main')).not.toHaveAttribute('data-desktop')
    expect(document.querySelector('[data-bottom-bar]')).not.toBeNull()
  })

  it('keeps an open form and a typed line when the window is made narrow', async () => {
    const window = stubDesktopWindow()
    const user = userEvent.setup()
    renderLive()
    await user.type(await screen.findByLabelText('Add or cancel an event'), 'picnic')
    await user.click(screen.getByRole('button', { name: /^dinner date,/ }))
    await user.click(screen.getByRole('button', { name: 'Edit' }))
    await user.type(screen.getByLabelText('Title'), '!')
    act(() => window.resize(false))
    expect(within(screen.getByRole('dialog')).getByLabelText('Title')).toHaveValue('dinner date!')
    expect(screen.getByLabelText('Add or cancel an event')).toHaveValue('picnic')
  })
})
