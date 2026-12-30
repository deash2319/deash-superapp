import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { stubDesktopWindow } from '../../../../../test/desktop-window'
import { letGo, pickUp, placeAt } from '../../../../../test/drag'
import { Toaster } from '@/lib/ui/toast'
import type { CalendarEvent } from '../../domain/calendar-event.entity'
import { createCalendarMocks } from '../../server/calendar.container'
import { CalendarTestStore } from '../calendar-test-store.component'
import { CalendarMonthScreen } from '../screens/calendar-month.screen'
import { CalendarWeekScreen } from '../screens/calendar-week.screen'

vi.mock('next/navigation', () => import('../../../../../test/next-navigation'))

// Monday 10 August 2026, noon.
const now = new Date(2026, 7, 10, 12)
const data = createCalendarMocks(now)
const at = (day: number, hour: number, minutes = 0) => new Date(2026, 7, day, hour, minutes)

const like = (id: string, change: Partial<CalendarEvent>): CalendarEvent => {
  const [first] = data.events
  if (!first) throw new Error('The sample calendar is empty')
  const plain = { recurrence: null, recursUntil: null, isAllDay: false, dayPeriod: null }
  return { ...first, ...plain, id, title: id, endsAt: null, ...change }
}

const dinner = like('dinner', { startsAt: at(12, 19), endsAt: at(12, 21) })
const gym = like('gym', { startsAt: at(12, 7), endsAt: at(12, 8), recurrence: 'weekly' })
const trip = like('trip', { isAllDay: true, startsAt: at(11, 0), endsAt: at(13, 0) })
const call = like('call', { dayPeriod: 'pm', startsAt: at(12, 0) })

/** An event in the grid; the panel on the right can list it too. */
const button = (name: RegExp) => {
  const [found, ...others] = screen
    .getAllByRole('button', { name })
    .filter((item) => item.hasAttribute('data-event'))
  if (!found || others.length) throw new Error(`Not one event called ${name}`)
  return found
}
const moving = () => screen.getByRole('status', { name: 'Moving' })
const dayOf = (name: RegExp) => button(name).closest('[data-day]')?.getAttribute('data-day')

beforeEach(() => {
  stubDesktopWindow()
  window.history.replaceState(null, '', '/calendar/week')
})
afterEach(() => vi.unstubAllGlobals())

describe('dragging in Week', () => {
  const TOP = 200

  /** Where a day of 10 to 16 August is at an hour, once the week is laid out: 100 px a day. */
  const spot = (day: number, hour: number): [number, number] => [
    (day - 10) * 100 + 50,
    TOP + hour * 44,
  ]
  const ROW_Y = TOP - 20

  const layOut = () => {
    const height = 24 * 44
    placeAt(screen.getByRole('group', { name: /^Hours/ }), {
      left: 0,
      top: TOP,
      width: 700,
      height,
    })
    document
      .querySelectorAll('[data-day]')
      .forEach((column, index) =>
        placeAt(column, { left: index * 100, top: TOP, width: 100, height }),
      )
    const row = document.querySelector('[data-any-time]')
    if (row) placeAt(row, { left: 0, top: TOP - 40, width: 700, height: 40 })
  }

  const renderWeek = (...events: CalendarEvent[]) => {
    render(
      <CalendarTestStore data={{ ...data, events }} now={now}>
        <CalendarWeekScreen />
        <Toaster />
      </CalendarTestStore>,
    )
    layOut()
  }

  it('moves an event to another day and time, in quarter hours, and undoes it', async () => {
    const user = userEvent.setup()
    renderWeek(dinner)
    pickUp(button(/^dinner, 7pm–9pm/), spot(12, 19.5), spot(14, 20.05))
    // Drawn there before it is let go, with where that is in words.
    expect(dayOf(/^dinner, 7:30pm–9:30pm/)).toBe('2026-08-14')
    expect(moving()).toHaveTextContent('dinner: Fri, Aug 14, 7:30pm–9:30pm')
    letGo()
    expect(moving()).toBeEmptyDOMElement()
    expect(dayOf(/^dinner, 7:30pm–9:30pm/)).toBe('2026-08-14')
    await user.click(await screen.findByRole('button', { name: 'Undo' }))
    expect(dayOf(/^dinner, 7pm–9pm/)).toBe('2026-08-12')
  })

  it('changes the end by the bottom edge', () => {
    renderWeek(dinner)
    const edge = button(/^dinner/).querySelector('[data-end-handle]')
    if (!edge) throw new Error('No bottom edge')
    pickUp(edge, spot(12, 21), spot(13, 22.2))
    letGo()
    expect(dayOf(/^dinner, 7pm–10:15pm/)).toBe('2026-08-12')
  })

  it('puts it back when it is let go outside, and on Escape', () => {
    renderWeek(dinner)
    pickUp(button(/^dinner/), spot(12, 19.5), [900, 20])
    letGo()
    expect(button(/^dinner, 7pm–9pm/)).toBeVisible()
    pickUp(button(/^dinner/), spot(12, 19.5), spot(14, 10))
    fireEvent.keyDown(document.body, { key: 'Escape' })
    letGo()
    expect(dayOf(/^dinner, 7pm–9pm/)).toBe('2026-08-12')
  })

  it('never takes the time off an event: the any-time row turns it away', () => {
    renderWeek(dinner, call)
    pickUp(button(/^dinner/), spot(12, 19.5), [450, ROW_Y])
    expect(moving()).toBeEmptyDOMElement()
    letGo()
    expect(button(/^dinner, 7pm–9pm/)).toBeVisible()
  })

  it('moves what has no hour along its row, and gives it a time in the hours', () => {
    renderWeek(call, trip)
    pickUp(button(/^trip/), [150, ROW_Y], [350, ROW_Y])
    letGo()
    expect(button(/^trip, Aug 13 to Aug 15/)).toBeVisible()
    pickUp(button(/^call, pm/), [250, ROW_Y], spot(12, 15))
    letGo()
    expect(dayOf(/^call, 3pm/)).toBe('2026-08-12')
    // Several days have no one hour to go to.
    pickUp(button(/^trip/), [350, ROW_Y], spot(12, 15))
    letGo()
    expect(button(/^trip, Aug 13 to Aug 15/)).toBeVisible()
  })

  it('asks about a repeat, and moves the one or every one', async () => {
    const user = userEvent.setup()
    renderWeek(gym)
    pickUp(button(/^gym/), spot(12, 7.5), spot(13, 8.5))
    letGo()
    const sheet = within(screen.getByRole('dialog', { name: 'Move gym?' }))
    await user.click(sheet.getByRole('button', { name: 'Cancel' }))
    expect(dayOf(/^gym, 7am–8am/)).toBe('2026-08-12')

    pickUp(button(/^gym/), spot(12, 7.5), spot(13, 8.5))
    letGo()
    await user.click(screen.getByRole('button', { name: 'Just this one' }))
    expect(dayOf(/^gym, 8am–9am/)).toBe('2026-08-13')
    await user.click(screen.getByRole('button', { name: 'Next week' }))
    expect(dayOf(/^gym, 7am–8am/)).toBe('2026-08-19')
    layOut()
    pickUp(button(/^gym/), spot(12, 7.5), spot(14, 7.5))
    letGo()
    await user.click(screen.getByRole('button', { name: 'Every one (past ones move too)' }))
    expect(dayOf(/^gym, 7am–8am/)).toBe('2026-08-21')
  })

  it('says what is on at the new time while it is held', () => {
    renderWeek(dinner, like('movie', { startsAt: at(14, 19), endsAt: at(14, 22) }))
    pickUp(button(/^dinner/), spot(12, 19.5), spot(14, 19.5))
    expect(screen.getByText(/movie at 7pm/)).toBeVisible()
  })

  it('opens the event on a click, and not after a drag', () => {
    renderWeek(dinner)
    pickUp(button(/^dinner/), spot(12, 19.5), spot(13, 19.5))
    letGo()
    fireEvent.click(button(/^dinner/), { detail: 1 })
    expect(screen.queryByRole('region', { name: 'dinner' })).not.toBeInTheDocument()
  })

  it('moves with Alt and the arrows, follows into the next week, and keeps the focus', async () => {
    const user = userEvent.setup()
    renderWeek(dinner)
    button(/^dinner/).focus()
    await user.keyboard('{Alt>}{ArrowDown}{ArrowRight>5/}')
    expect(moving()).toHaveTextContent('dinner: Mon, Aug 17, 7:15pm–9:15pm')
    await user.keyboard('{/Alt}')
    expect(dayOf(/^dinner, 7:15pm–9:15pm/)).toBe('2026-08-17')
    await waitFor(() => expect(button(/^dinner/)).toHaveFocus())
    expect(button(/^dinner/)).toHaveAccessibleDescription(/hold Alt and press the arrow keys/)
  })
})

describe('dragging in Month', () => {
  /** The middle of a day in August 2026, which starts on a Saturday: cells of 100 by 100 px. */
  const middle = (day: number): [number, number] => [
    ((day + 4) % 7) * 100 + 50,
    Math.floor((day + 4) / 7) * 100 + 50,
  ]

  const renderMonth = (...events: CalendarEvent[]) => {
    render(
      <CalendarTestStore data={{ ...data, events }} now={now}>
        <CalendarMonthScreen day={undefined} />
      </CalendarTestStore>,
    )
    document.querySelectorAll('[data-day]').forEach((cell, index) =>
      placeAt(cell, {
        left: (index % 7) * 100,
        top: Math.floor(index / 7) * 100,
        width: 100,
        height: 100,
      }),
    )
  }

  it('moves to another day and keeps the time', () => {
    renderMonth(dinner)
    pickUp(button(/^dinner/), middle(12), middle(21))
    expect(moving()).toHaveTextContent('dinner: Fri, Aug 21, 7pm–9pm')
    letGo()
    expect(button(/^dinner, 7pm–9pm/)).toHaveAttribute('data-event', 'dinner 2026-08-21')
  })

  it('moves several days whole, from whichever day it is held', () => {
    renderMonth(trip)
    pickUp(button(/^trip/), middle(13), middle(14))
    letGo()
    expect(button(/^trip, Aug 12 to Aug 14/)).toBeVisible()
  })

  it('moves a day or a week with the keyboard', async () => {
    const user = userEvent.setup()
    renderMonth(dinner)
    button(/^dinner/).focus()
    await user.keyboard('{Alt>}{ArrowDown}{ArrowLeft}{/Alt}')
    expect(button(/^dinner/)).toHaveAttribute('data-event', 'dinner 2026-08-18')
    await waitFor(() => expect(button(/^dinner/)).toHaveFocus())
  })
})
