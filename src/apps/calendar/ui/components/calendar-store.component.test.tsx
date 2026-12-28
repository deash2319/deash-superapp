import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { toast } from '@/lib/ui/toast'
import { createMockCalendarContainer, type CalendarBackend } from '../../server/calendar.container'
import { useCalendarStore } from '../hooks/use-calendar-store.hook'
import { CalendarStore } from './calendar-store.component'

vi.mock('@/lib/ui/toast', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }))

const now = new Date(2026, 7, 10, 12)

const Probe = () => {
  const { data, dispatch, sample } = useCalendarStore()
  const [badge] = data.badges
  return (
    <div>
      <output aria-label="events">{data.events.map((event) => event.title).join(',')}</output>
      <output aria-label="mode">{sample ? 'sample' : 'live'}</output>
      <button
        type="button"
        onClick={() =>
          dispatch({
            type: 'addEvent',
            now,
            draft: {
              title: 'board games',
              badgeId: badge?.id ?? '',
              isAllDay: false,
              dayPeriod: null,
              startsAt: new Date(2026, 7, 11, 20),
              endsAt: null,
              recurrence: null,
              recursUntil: null,
              location: null,
              notes: null,
              link: null,
            },
          })
        }
      >
        Add
      </button>
    </div>
  )
}

/** The sample container, with some calls swapped out, as a stand-in for the server. */
const backend = (overrides: Partial<CalendarBackend> = {}): CalendarBackend => ({
  ...createMockCalendarContainer('empty', now),
  ...overrides,
})

describe('CalendarStore', () => {
  beforeEach(() => vi.clearAllMocks())

  it('runs on sample data when no backend is given', async () => {
    render(
      <CalendarStore>
        <Probe />
      </CalendarStore>,
    )
    expect(await screen.findByLabelText('mode')).toHaveTextContent('sample')
  })

  it('shows a change at once and saves it through the backend, with the same id', async () => {
    const user = userEvent.setup()
    const live = backend()
    const addEvent = vi.spyOn(live, 'addEvent')
    render(
      <CalendarStore live={live}>
        <Probe />
      </CalendarStore>,
    )
    expect(await screen.findByLabelText('mode')).toHaveTextContent('live')
    await user.click(screen.getByRole('button', { name: 'Add' }))

    expect(screen.getByLabelText('events')).toHaveTextContent('board games')
    expect(addEvent).toHaveBeenCalledWith(
      expect.objectContaining({ id: expect.any(String), draft: expect.any(Object) }),
    )
    const loaded = await live.load()
    expect(loaded.ok && loaded.value.events.map((event) => event.title)).toEqual(['board games'])
  })

  it('says so and shows the saved calendar again when saving fails', async () => {
    const user = userEvent.setup()
    const live = backend({ addEvent: async () => ({ ok: false, error: 'not-found' }) })
    render(
      <CalendarStore live={live}>
        <Probe />
      </CalendarStore>,
    )
    await user.click(await screen.findByRole('button', { name: 'Add' }))

    await vi.waitFor(() => expect(toast.error).toHaveBeenCalled())
    await vi.waitFor(() => expect(screen.getByLabelText('events')).toHaveTextContent(''))
  })

  it('offers to try again when the calendar cannot be loaded', async () => {
    const user = userEvent.setup()
    const load = vi
      .fn<CalendarBackend['load']>()
      .mockResolvedValueOnce({ ok: false, error: 'no-household' })
      .mockImplementation(() => backend().load())
    render(
      <CalendarStore live={backend({ load })}>
        <Probe />
      </CalendarStore>,
    )
    expect(await screen.findByRole('alert')).toHaveTextContent('not in a household')

    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByLabelText('mode')).toHaveTextContent('live')
  })

  it('reports a load that throws in plain words', async () => {
    render(
      <CalendarStore live={backend({ load: () => Promise.reject(new Error('offline')) })}>
        <Probe />
      </CalendarStore>,
    )
    expect(await screen.findByRole('alert')).toHaveTextContent('Check your connection')
  })

  describe('starting from what the server read', () => {
    const START = {
      userId: 'u1',
      badges: [{ id: 'b1', memberId: 'u1', name: 'deon', colour: '#5B5FEF', position: 0 }],
      events: [],
      seenEventIds: [],
    }

    it('starts ready with initial data and makes no load call', () => {
      const live = backend()
      const load = vi.spyOn(live, 'load')
      render(
        <CalendarStore live={live} initial={START}>
          <Probe />
        </CalendarStore>,
      )
      expect(screen.getByLabelText('mode')).toHaveTextContent('live')
      expect(load).not.toHaveBeenCalled()
    })

    it('loads from the browser when initial is null', async () => {
      const live = backend()
      const load = vi.spyOn(live, 'load')
      render(
        <CalendarStore live={live} initial={null}>
          <Probe />
        </CalendarStore>,
      )
      expect(await screen.findByLabelText('mode')).toHaveTextContent('live')
      expect(load).toHaveBeenCalledOnce()
    })
  })
})
