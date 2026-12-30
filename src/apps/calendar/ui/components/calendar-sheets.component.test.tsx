import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useEffect } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { eventsOnDay } from '../../domain/calendar-day-events.entity'
import { createCalendarMocks } from '../../server/calendar.container'
import { CalendarTestStore } from '../calendar-test-store.component'
import { useCalendarPanel } from '../hooks/use-calendar-panel.hook'
import { useCalendarStore, type CalendarData } from '../hooks/use-calendar-store.hook'
import { CalendarListScreen } from '../screens/calendar-list.screen'
import { CalendarEventList } from './calendar-event-list.component'
import { CalendarSheets } from './calendar-sheets.component'
import { toast } from '@/lib/ui/toast'

vi.mock('@/lib/ui/toast', () => ({ toast: vi.fn() }))

beforeEach(() => vi.mocked(toast).mockClear())

const now = new Date(2026, 7, 10, 12)
const data = createCalendarMocks(now)

/** A day's list with the sheets round it, as a screen holds them. */
const Day = ({ day }: { day: Date }) => {
  const panel = useCalendarPanel()
  return (
    <>
      <CalendarEventList
        day={day}
        events={eventsOnDay(data.events, day)}
        onOpen={panel.onOpen}
        onDelete={panel.onDelete}
      />
      <CalendarSheets panel={panel} />
    </>
  )
}

const renderDay = (day: Date) =>
  render(
    <CalendarTestStore data={data} now={now}>
      <Day day={day} />
    </CalendarTestStore>,
  )

describe('CalendarSheets', () => {
  it('opens the event sheet when an event is tapped', async () => {
    const user = userEvent.setup()
    renderDay(new Date(2026, 7, 12))
    await user.click(screen.getByRole('button', { name: /^dinner date,/ }))
    expect(await screen.findByRole('dialog')).toHaveTextContent('Burnt Ends')
  })

  it('deletes a one-off in one tap, with Undo', async () => {
    const user = userEvent.setup()
    renderDay(new Date(2026, 7, 12))
    await user.click(screen.getByRole('button', { name: 'Delete dinner date' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(toast).toHaveBeenCalledWith('Deleted dinner date', expect.anything())
  })

  it('asks which ones to delete when the event repeats, naming this day', async () => {
    const user = userEvent.setup()
    renderDay(new Date(2026, 7, 24))
    await user.click(screen.getByRole('button', { name: 'Delete gym' }))
    expect(toast).not.toHaveBeenCalled()
    const sheet = within(await screen.findByRole('dialog', { name: 'Delete gym?' }))
    await user.click(sheet.getByRole('button', { name: 'Just this one (Mon, Aug 24)' }))
    expect(toast).toHaveBeenCalledWith('Removed gym on Aug 24', expect.anything())
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})

describe('a night still running the next morning', () => {
  const gym = data.events.find((event) => event.id === 'mock-gym')
  if (!gym) throw new Error('The sample calendar has no gym')
  // Mondays 10pm to Tuesdays 10am.
  const night = {
    ...gym,
    startsAt: new Date(2026, 7, 3, 22),
    endsAt: new Date(2026, 7, 4, 10),
  }
  const renderMorning = () =>
    render(
      <CalendarTestStore data={{ ...data, events: [night] }} now={now}>
        <CalendarListScreen />
      </CalendarTestStore>,
    )
  const tomorrow = () => within(screen.getByRole('region', { name: 'Tomorrow' }))

  it('is taken out by the night it started, on both days', async () => {
    const user = userEvent.setup()
    renderMorning()
    await user.click(tomorrow().getByRole('button', { name: 'Delete gym' }))
    const sheet = within(await screen.findByRole('dialog', { name: 'Delete gym?' }))
    await user.click(sheet.getByRole('button', { name: 'Just this one (Mon, Aug 10)' }))
    expect(toast).toHaveBeenCalledWith('Removed gym on Aug 10', expect.anything())
    expect(screen.queryByRole('region', { name: 'Tomorrow' })).not.toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Today' })).not.toBeInTheDocument()
  })

  it('opens with the night it started', async () => {
    const user = userEvent.setup()
    renderMorning()
    await user.click(tomorrow().getByRole('button', { name: /^gym, until 10am/ }))
    expect(await screen.findByRole('dialog')).toHaveTextContent('Today, 10pm–10am')
  })
})

describe('a form open while the calendar is read again', () => {
  let showLatest: (latest: CalendarData) => void = () => undefined

  const Latest = () => {
    const { dispatch } = useCalendarStore()
    useEffect(() => {
      showLatest = (latest) => dispatch({ type: 'replaceAll', data: latest })
    }, [dispatch])
    return null
  }

  const typeATitle = async () => {
    const user = userEvent.setup()
    render(
      <CalendarTestStore data={data} now={now}>
        <Latest />
        <CalendarListScreen />
      </CalendarTestStore>,
    )
    await user.click(screen.getByRole('button', { name: /^dinner date,/ }))
    await user.click(screen.getByRole('button', { name: 'Edit' }))
    await user.type(screen.getByLabelText('Title'), ' at 8')
  }

  it('keeps what was typed when the event moved to another day', async () => {
    await typeATitle()
    const events = data.events.map((event) =>
      event.id === 'mock-dinner'
        ? { ...event, startsAt: new Date(2026, 7, 14, 19), endsAt: null }
        : event,
    )
    act(() => showLatest({ ...data, events }))
    expect(screen.getByLabelText('Title')).toHaveValue('dinner date at 8')
  })

  it('keeps what was typed when the event is gone, even the last one', async () => {
    await typeATitle()
    act(() => showLatest({ ...data, events: [] }))
    expect(screen.getByLabelText('Title')).toHaveValue('dinner date at 8')
  })
})
