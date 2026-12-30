import { act, renderHook } from '@testing-library/react'
import type { ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { eventsOnDay } from '../../domain/calendar-day-events.entity'
import { occurrenceDraft, shiftedBy, endingAt } from '../../domain/calendar-move.entity'
import { createCalendarMocks, createMockCalendarContainer } from '../../server/calendar.container'
import { CalendarStore } from '../components/calendar-store.component'
import { useCalendarMove } from './use-calendar-move.hook'
import { useCalendarStore } from './use-calendar-store.hook'

const toast = vi.hoisted(() => Object.assign(vi.fn(), { error: vi.fn() }))
vi.mock('@/lib/ui/toast', () => ({ toast }))

const now = new Date(2026, 7, 10, 12)
const data = createCalendarMocks(now)
const onMoved = vi.fn()

/** One of the sample events on a day it is on. */
const pick = (id: string, day: Date) => {
  const listed = eventsOnDay(data.events, day).find(({ event }) => event.id === id)
  if (!listed) throw new Error(`${id} is not on that day`)
  return listed
}
const dinner = pick('mock-dinner', new Date(2026, 7, 12))
const gym = pick('mock-gym', new Date(2026, 7, 24))

const byId = (events: typeof data.events) => [...events].sort((a, b) => a.id.localeCompare(b.id))

const setUp = () => {
  const backend = createMockCalendarContainer('sample', now)
  const { result } = renderHook(
    () => ({ moving: useCalendarMove({ onMoved }), store: useCalendarStore() }),
    {
      wrapper: ({ children }: { children: ReactNode }) => (
        <CalendarStore live={backend} initial={data}>
          {children}
        </CalendarStore>
      ),
    },
  )
  const moving = () => result.current.moving
  const undo = async () => {
    const { action } = toast.mock.lastCall?.[1] as { action: { onClick: () => void } }
    await act(async () => action.onClick())
  }
  const stored = async () => {
    const loaded = await backend.load()
    return loaded.ok ? byId(loaded.value.events) : []
  }
  return { backend, moving, undo, stored, shown: () => result.current.store.data.events }
}

beforeEach(() => vi.clearAllMocks())

describe('a one-off', () => {
  const later = shiftedBy(occurrenceDraft(dinner), { days: 2, minutes: 30 })

  it('shows where it would go, and saves nothing until it is dropped', async () => {
    const { moving, shown, stored } = setUp()
    act(() => moving().propose({ listed: dinner, draft: later }))
    expect(moving().events.find(({ id }) => id === 'mock-dinner')).toMatchObject({
      startsAt: new Date(2026, 7, 14, 19, 30),
    })
    expect(shown()).toEqual(data.events)
    act(() => moving().cancel())
    act(() => moving().drop())
    expect(moving().events).toEqual(data.events)
    expect(await stored()).toEqual(byId(data.events))
  })

  it('is kept on a drop, with Undo', async () => {
    const { moving, stored, undo } = setUp()
    await act(async () => {
      moving().propose({ listed: dinner, draft: later })
      moving().drop()
    })
    const start = async () => (await stored()).find(({ id }) => id === 'mock-dinner')?.startsAt
    expect(await start()).toEqual(new Date(2026, 7, 14, 19, 30))
    expect(moving().move).toBeNull()
    expect(onMoved).toHaveBeenCalledExactlyOnceWith(new Date(2026, 7, 14))
    expect(toast).toHaveBeenCalledWith(
      'Moved dinner date to Fri, Aug 14, 7:30pm',
      expect.anything(),
    )
    await undo()
    expect(await start()).toEqual(new Date(2026, 7, 12, 19))
  })

  it('does nothing when it is dropped where it was', async () => {
    const { moving } = setUp()
    await act(async () => {
      moving().propose({ listed: dinner, draft: occurrenceDraft(dinner) })
      moving().drop()
    })
    expect(toast).not.toHaveBeenCalled()
  })

  it('says it is longer when only the end moved', async () => {
    const { moving } = setUp()
    const draft = endingAt(occurrenceDraft(dinner), new Date(2026, 7, 12), 22 * 60)
    await act(async () => {
      moving().propose({ listed: dinner, draft })
      moving().drop()
    })
    expect(toast).toHaveBeenCalledWith('Changed dinner date to 7pm–10pm', expect.anything())
  })

  it('writes nothing over what the other person changed meanwhile', async () => {
    const { moving, stored, backend } = setUp()
    const was = occurrenceDraft(dinner)
    await backend.saveEvent({ id: 'mock-dinner', draft: { ...was, title: 'supper' }, was })
    await act(async () => {
      moving().propose({ listed: dinner, draft: later })
      moving().drop()
    })
    expect((await stored()).find(({ id }) => id === 'mock-dinner')).toMatchObject({
      title: 'supper',
      startsAt: new Date(2026, 7, 12, 19),
    })
    expect(toast.error).toHaveBeenCalled()
  })
})

describe('a repeat', () => {
  const nextDay = shiftedBy(occurrenceDraft(gym), { days: 1 })
  const dropped = async () => {
    const set = setUp()
    await act(async () => {
      set.moving().propose({ listed: gym, draft: nextDay })
      set.moving().drop()
    })
    expect(set.moving().isAsking).toBe(true)
    expect(toast).not.toHaveBeenCalled()
    return set
  }
  const onDays = (events: typeof data.events) =>
    [24, 25, 31].map((day) =>
      eventsOnDay(events, new Date(2026, 7, day)).some(({ event }) => event.title === 'gym'),
    )

  it('moves just the one, and puts it back with Undo', async () => {
    const { moving, stored, undo } = await dropped()
    await act(async () => moving().keep('one'))
    expect(moving().isAsking).toBe(false)
    expect(onDays(await stored())).toEqual([false, true, true])
    expect(toast).toHaveBeenCalledWith('Moved gym to Tue, Aug 25, 7am', expect.anything())
    await undo()
    expect(await stored()).toEqual(byId(data.events))
  })

  it('moves every one, and puts them back with Undo', async () => {
    const { moving, stored, undo } = await dropped()
    await act(async () => moving().keep('every'))
    expect(onDays(await stored())).toEqual([false, true, false])
    expect(toast).toHaveBeenCalledWith(
      'Moved every gym. This one is now Tue, Aug 25, 7am',
      expect.anything(),
    )
    await undo()
    expect(await stored()).toEqual(byId(data.events))
  })

  it('leaves everything as it was on Cancel', async () => {
    const { moving, stored } = await dropped()
    act(() => moving().cancel())
    expect(moving()).toMatchObject({ isAsking: false, move: null })
    expect(await stored()).toEqual(byId(data.events))
  })
})
