import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { eventsOnDay } from '../../domain/calendar-day-events.entity'
import { createCalendarMocks } from '../../server/calendar.container'
import { HOUR_STEPS, MONTH_STEPS, useCalendarMoveKeys } from './use-calendar-move-keys.hook'

const now = new Date(2026, 7, 10, 12)
const [dinner] = eventsOnDay(createCalendarMocks(now).events, new Date(2026, 7, 12))
if (!dinner) throw new Error('The sample calendar has no dinner')

const onPropose = vi.fn()
const onDrop = vi.fn()
const onCancel = vi.fn()

const Event = ({ steps }: { steps: typeof HOUR_STEPS }) => {
  const { startMove } = useCalendarMoveKeys({ steps, onPropose, onDrop, onCancel })
  return (
    <button type="button" onKeyDown={(event) => startMove(event, dinner)}>
      dinner
    </button>
  )
}

const down = (key: string, altKey = true) =>
  fireEvent.keyDown(screen.getByRole('button'), { key, altKey })
const proposed = () =>
  (onPropose.mock.lastCall?.[0] as { draft: { startsAt: Date } }).draft.startsAt

beforeEach(() => vi.clearAllMocks())

it('moves a day and a quarter hour at a time, and drops when Alt is let go', () => {
  render(<Event steps={HOUR_STEPS} />)
  // The browser must not take Alt with an arrow for Back.
  expect(down('ArrowRight')).toBe(false)
  expect(proposed()).toEqual(new Date(2026, 7, 13, 19))
  down('ArrowDown')
  down('ArrowDown')
  down('ArrowLeft')
  expect(proposed()).toEqual(new Date(2026, 7, 12, 19, 30))
  expect(onDrop).not.toHaveBeenCalled()
  fireEvent.keyUp(window, { key: 'Alt' })
  expect(onDrop).toHaveBeenCalledOnce()
  // Done: the next arrow starts afresh.
  fireEvent.keyUp(window, { key: 'Alt' })
  expect(onDrop).toHaveBeenCalledOnce()
})

it('moves a week up and down in Month', () => {
  render(<Event steps={MONTH_STEPS} />)
  down('ArrowDown')
  expect(proposed()).toEqual(new Date(2026, 7, 19, 19))
})

it('puts it back on Escape', () => {
  render(<Event steps={HOUR_STEPS} />)
  down('ArrowRight')
  down('Escape', false)
  expect(onCancel).toHaveBeenCalledOnce()
  fireEvent.keyUp(window, { key: 'Alt' })
  expect(onDrop).not.toHaveBeenCalled()
})

it('leaves the arrows alone without Alt', () => {
  render(<Event steps={HOUR_STEPS} />)
  expect(down('ArrowRight', false)).toBe(true)
  expect(onPropose).not.toHaveBeenCalled()
})
