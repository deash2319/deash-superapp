import { act, fireEvent, render, renderHook, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { toast } from '@/lib/ui/toast'
import { draftOf, type CalendarEvent } from '../../domain/calendar-event.entity'
import { DEFAULT_VIEW_SETTINGS } from '../../domain/calendar-view-settings.entity'
import {
  createCalendarMocks,
  createMockCalendarContainer,
  type CalendarBackend,
  type CalendarData,
} from '../../server/calendar.container'
import { useCalendarStore, type CalendarAction } from '../hooks/use-calendar-store.hook'
import { CalendarStore } from './calendar-store.component'

vi.mock('@/lib/ui/toast', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }))

const now = new Date(2026, 7, 10, 12)
const [sampleEvent] = createCalendarMocks(now).events as [CalendarEvent]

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
      viewSettings: DEFAULT_VIEW_SETTINGS,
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

  describe('kept fresh', () => {
    const title = (name: string, id = name): CalendarEvent => ({
      ...sampleEvent,
      id,
      title: name,
    })
    const withEvents = async (...events: CalendarEvent[]): Promise<CalendarData> => {
      const loaded = await backend().load()
      if (!loaded.ok) throw new Error('The sample calendar did not load')
      return { ...loaded.value, events }
    }

    /** Opens the store on one event, 20 seconds ago, on a backend that now has another. */
    const setUp = async (overrides: Partial<CalendarBackend> = {}, refreshEveryMs?: number) => {
      const initial = await withEvents(title('dinner'))
      const latest = await withEvents(title('dinner'), title('concert'))
      const load = vi.fn<CalendarBackend['load']>(async () => ({ ok: true, value: latest }))
      vi.useFakeTimers()
      render(
        <CalendarStore
          live={backend({ load, ...overrides })}
          initial={initial}
          refreshEveryMs={refreshEveryMs}
        >
          <Probe />
        </CalendarStore>,
      )
      await wait(20_000)
      return { load, latest }
    }

    const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms))
    const comeBack = () =>
      act(async () => void document.dispatchEvent(new Event('visibilitychange')))
    const shown = () => screen.getByLabelText('events').textContent

    afterEach(() => vi.useRealTimers())

    it('shows what the other person added when the app is opened again', async () => {
      await setUp()
      expect(shown()).toBe('dinner')
      await comeBack()
      expect(shown()).toBe('dinner,concert')
    })

    it('reads by itself every so often only where it is asked to', async () => {
      const { load } = await setUp({}, 180_000)
      await wait(160_000)
      expect(load).toHaveBeenCalledOnce()
      expect(shown()).toBe('dinner,concert')
    })

    it('never puts back what was changed after the read started', async () => {
      const { load, latest } = await setUp()
      let answer: (result: Awaited<ReturnType<CalendarBackend['load']>>) => void = () => undefined
      load.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)))
      await comeBack()
      fireEvent.click(screen.getByRole('button', { name: 'Add' }))
      expect(shown()).toContain('board games')
      await act(async () => answer({ ok: true, value: latest }))
      expect(shown()).toContain('board games')
    })

    it.each([
      ['the person was signed out', async () => ({ ok: false, error: 'signed-out' }) as const],
      ['the connection failed', () => Promise.reject(new Error('offline'))],
    ])('says nothing and keeps the screen when %s', async (_, load) => {
      await setUp({ load })
      await comeBack()
      expect(shown()).toBe('dinner')
      expect(screen.queryByRole('alert')).not.toBeInTheDocument()
      expect(toast.error).not.toHaveBeenCalled()
    })

    it('keeps a change made while a failed one is being taken back', async () => {
      const addEvent = vi
        .fn<CalendarBackend['addEvent']>()
        .mockResolvedValueOnce({ ok: false, error: 'invalid-input' })
        .mockResolvedValue({ ok: true, value: undefined } as never)
      const { load, latest } = await setUp({ addEvent })
      let answer: (result: Awaited<ReturnType<CalendarBackend['load']>>) => void = () => undefined
      load.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)))
      load.mockResolvedValue({
        ok: true,
        value: { ...latest, events: [...latest.events, title('board games')] },
      })
      const add = screen.getByRole('button', { name: 'Add' })
      await act(async () => fireEvent.click(add))
      expect(toast.error).toHaveBeenCalledOnce()
      await act(async () => fireEvent.click(add))
      await act(async () => answer({ ok: true, value: latest }))
      expect(shown()).toBe('dinner,concert,board games')
    })
  })

  describe('a change the other person got to first', () => {
    /** Two phones on one calendar: this one shows `dinner`, which the other has since renamed. */
    const setUp = async (overrides: Partial<CalendarBackend> = {}) => {
      const shared = createMockCalendarContainer('sample', now)
      const loaded = await shared.load()
      if (!loaded.ok) throw new Error('The sample calendar did not load')
      const was = draftOf(sampleEvent)
      const live = { ...shared, ...overrides }
      const { result } = renderHook(() => useCalendarStore(), {
        wrapper: ({ children }: { children: ReactNode }) => (
          <CalendarStore live={live} initial={loaded.value}>
            <Probe />
            {children}
          </CalendarStore>
        ),
      })
      const theirs = { ...was, title: 'theirs' }
      await shared.saveEvent({ id: sampleEvent.id, draft: theirs, was })
      const mine: CalendarAction = {
        type: 'saveEvent',
        id: sampleEvent.id,
        draft: { ...was, title: 'mine' },
        was,
      }
      const current = () => result.current
      return { current, mine, theirs }
    }
    const shown = () => screen.getByLabelText('events')

    it('says so and shows theirs, after a change shown at once', async () => {
      const { current, mine } = await setUp()
      await act(async () => current().dispatch(mine))
      expect(toast.error).toHaveBeenCalledWith(
        'That was changed on another phone. Showing the latest.',
      )
      expect(shown()).toHaveTextContent('theirs')
    })

    it('gives the answer to a save that waits, with theirs ready to look at', async () => {
      const { current, mine } = await setUp()
      await act(async () => {
        expect(await current().save(mine)).toEqual({ ok: false, error: 'changed-meanwhile' })
      })
      expect(shown()).toHaveTextContent('theirs')
      expect(toast.error).not.toHaveBeenCalled()
    })

    it('shows a save that waits only once it is kept', async () => {
      const { current, mine, theirs } = await setUp()
      await act(async () => {
        const saving = current().save({ ...mine, was: theirs } as CalendarAction)
        expect(shown()).not.toHaveTextContent('mine')
        expect((await saving).ok).toBe(true)
      })
      expect(shown()).toHaveTextContent('mine')
    })

    it('never calls old data the latest: a clash that cannot be read asks to try again', async () => {
      const { current, mine } = await setUp({ load: () => Promise.reject(new Error('offline')) })
      await act(async () => {
        expect(await current().save(mine)).toEqual({ ok: false, error: 'not-reached' })
      })
    })

    it('answers when the server cannot be reached', async () => {
      const { current, mine } = await setUp({
        saveEvent: () => Promise.reject(new Error('offline')),
      })
      await act(async () => {
        expect(await current().save(mine)).toEqual({ ok: false, error: 'not-reached' })
      })
    })
  })
})
